import { useCallback, useEffect, useState } from "react";
import { BellIcon, CheckCheckIcon } from "lucide-react";
import { api } from "../lib/api";
import { formatoFechaHora } from "../lib/plazos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Notificacion {
  id: number;
  mensaje: string;
  enlace: string | null;
  leida: number;
  creado_en: string;
}

const SONDEO_MS = 60_000;

/** Campana de notificaciones de la cabecera (spec 06, HU-06.2). */
export function Notificaciones({
  onAbrir,
}: {
  onAbrir: (enlace: string) => void;
}) {
  const [noLeidas, setNoLeidas] = useState(0);
  const [lista, setLista] = useState<Notificacion[] | null>(null);

  const contar = useCallback(async () => {
    if (document.hidden) return;
    const r = await api("/notificaciones/contador").catch(() => null);
    if (r?.ok)
      setNoLeidas(((await r.json()) as { no_leidas: number }).no_leidas);
  }, []);

  useEffect(() => {
    contar();
    const t = setInterval(contar, SONDEO_MS);
    document.addEventListener("visibilitychange", contar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", contar);
    };
  }, [contar]);

  const cargar = async () => {
    const j = (await api("/notificaciones").then((r) => r.json())) as {
      datos: Notificacion[];
      no_leidas: number;
    };
    setLista(j.datos);
    setNoLeidas(j.no_leidas);
  };

  const abrir = async (n: Notificacion) => {
    if (!n.leida) {
      setNoLeidas((x) => Math.max(0, x - 1));
      setLista(
        (l) => l?.map((x) => (x.id === n.id ? { ...x, leida: 1 } : x)) ?? l,
      );
      api(`/notificaciones/${n.id}/leer`, { method: "POST" });
    }
    if (n.enlace) onAbrir(n.enlace);
  };

  const leerTodas = async () => {
    await api("/notificaciones/leer-todas", { method: "POST" });
    setNoLeidas(0);
    setLista((l) => l?.map((x) => ({ ...x, leida: 1 })) ?? l);
  };

  return (
    <DropdownMenu onOpenChange={(o) => o && cargar()}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            noLeidas ? `${noLeidas} notificaciones sin leer` : "Notificaciones"
          }
        >
          <BellIcon />
          {noLeidas > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
              {noLeidas > 99 ? "99+" : noLeidas}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between px-3 py-2">
          <DropdownMenuLabel className="p-0">Notificaciones</DropdownMenuLabel>
          {noLeidas > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7"
              onClick={leerTodas}
            >
              <CheckCheckIcon /> Marcar todas
            </Button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <ScrollArea className="max-h-96">
          {lista === null && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Cargando…
            </p>
          )}
          {lista?.length === 0 && (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <BellIcon className="size-8 opacity-40" />
              No tienes notificaciones
            </div>
          )}
          {lista?.map((n) => (
            <DropdownMenuItem
              key={n.id}
              onSelect={() => abrir(n)}
              className="flex items-start gap-3 rounded-none px-3 py-2.5"
            >
              <span
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  n.leida ? "bg-transparent" : "bg-primary",
                )}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={cn(
                    "text-sm leading-snug whitespace-normal",
                    !n.leida && "font-medium",
                  )}
                >
                  {n.mensaje}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatoFechaHora(n.creado_en)}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
