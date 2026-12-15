import { useEffect, useState } from "react";
import {
  AlarmClockIcon,
  ClipboardListIcon,
  FolderOpenIcon,
  InboxIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { api } from "../lib/api";
import {
  ESTADOS_SOLICITUD,
  ESTADO_LABEL,
  type EstadoSolicitud,
} from "../lib/tipos";
import type { VistaBandeja } from "./Solicitudes";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface Resumen {
  por_atender: number;
  por_derivar: number;
  vencidas: number;
  por_vencer: number;
  mis_abiertas: number;
  gestor: boolean;
  por_estado: Partial<Record<EstadoSolicitud, number>>;
}

const COLOR_ESTADO: Record<EstadoSolicitud, string> = {
  REGISTRADA: "bg-sky-500",
  DERIVADA: "bg-indigo-500",
  EN_ATENCION: "bg-amber-500",
  OBSERVADA: "bg-red-500",
  ATENDIDA: "bg-emerald-500",
  CERRADA: "bg-slate-400",
  ANULADA: "bg-slate-200",
};

/** Tarjetas de seguimiento del inicio (spec 06, HU-06.4). */
export function Seguimiento({
  irABandeja,
  rolAtiende,
}: {
  irABandeja: (vista: VistaBandeja) => void;
  /** Si el rol atiende solicitudes (especialistas y gestores). */
  rolAtiende: boolean;
}) {
  const [r, setR] = useState<Resumen | null>(null);
  useEffect(() => {
    api("/solicitudes/resumen")
      .then((x) => x.json())
      .then(setR)
      .catch(() => {});
  }, []);

  if (!r)
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );

  const tarjetas: {
    vista: VistaBandeja;
    titulo: string;
    valor: number;
    icono: LucideIcon;
    alerta?: boolean;
  }[] = [
    ...(rolAtiende
      ? [
          {
            vista: "asignadas" as const,
            titulo: "Por atender",
            valor: r.por_atender,
            icono: InboxIcon,
          },
        ]
      : []),
    ...(r.gestor
      ? [
          {
            vista: "por_derivar" as const,
            titulo: "Por derivar",
            valor: r.por_derivar,
            icono: ClipboardListIcon,
          },
        ]
      : []),
    ...(!rolAtiende
      ? [
          {
            vista: "mias" as const,
            titulo: "Mis solicitudes abiertas",
            valor: r.mis_abiertas,
            icono: FolderOpenIcon,
          },
        ]
      : []),
    {
      vista: "por_vencer",
      titulo: "Por vencer (2 días)",
      valor: r.por_vencer,
      icono: AlarmClockIcon,
      alerta: r.por_vencer > 0,
    },
    {
      vista: "vencidas",
      titulo: "Vencidas",
      valor: r.vencidas,
      icono: TriangleAlertIcon,
      alerta: r.vencidas > 0,
    },
  ];

  const total = ESTADOS_SOLICITUD.reduce(
    (n, e) => n + (r.por_estado[e] ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tarjetas.map((t) => {
          const Icono = t.icono;
          const rojo = t.alerta && t.vista === "vencidas";
          return (
            <Card
              key={t.vista}
              role="button"
              tabIndex={0}
              onClick={() => irABandeja(t.vista)}
              onKeyDown={(e) => e.key === "Enter" && irABandeja(t.vista)}
              className="cursor-pointer py-4 transition-shadow hover:shadow-md"
            >
              <CardContent className="flex items-center gap-4 px-4">
                <div
                  className={cn(
                    "flex size-11 shrink-0 items-center justify-center rounded-lg",
                    rojo
                      ? "bg-red-100 text-red-700"
                      : t.alerta
                        ? "bg-amber-100 text-amber-700"
                        : "bg-primary/10 text-primary",
                  )}
                >
                  <Icono className="size-5" />
                </div>
                <div>
                  <p className="text-2xl font-semibold tabular-nums">
                    {t.valor}
                  </p>
                  <p className="text-sm text-muted-foreground">{t.titulo}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {total > 0 && (
        <Card className="py-4">
          <CardContent className="flex flex-col gap-3 px-4">
            <p className="text-sm font-medium">
              Solicitudes por estado{" "}
              <span className="font-normal text-muted-foreground">
                ({total} en tu alcance)
              </span>
            </p>
            <div className="flex h-3 overflow-hidden rounded-full bg-muted">
              {ESTADOS_SOLICITUD.map((e) =>
                r.por_estado[e] ? (
                  <div
                    key={e}
                    className={COLOR_ESTADO[e]}
                    style={{
                      width: `${((r.por_estado[e] ?? 0) / total) * 100}%`,
                    }}
                    title={`${ESTADO_LABEL[e]}: ${r.por_estado[e]}`}
                  />
                ) : null,
              )}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {ESTADOS_SOLICITUD.filter((e) => r.por_estado[e]).map((e) => (
                <span key={e} className="flex items-center gap-1.5">
                  <span
                    className={cn("size-2 rounded-full", COLOR_ESTADO[e])}
                  />
                  {ESTADO_LABEL[e]}{" "}
                  <span className="font-medium text-foreground">
                    {r.por_estado[e]}
                  </span>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
