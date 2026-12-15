import { useEffect, useRef, useState } from "react";
import { BotIcon, MessageCircleIcon, SendHorizontalIcon } from "lucide-react";
import { api } from "../lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type Msg = { role: "user" | "assistant"; content: string };

const SUGERENCIAS = [
  "¿Cómo van mis solicitudes?",
  "¿Cómo registro una incidencia?",
  "¿Qué plazo tiene una constancia de trabajo?",
  "¿Cómo activo mi cuenta?",
];

/** Asistente IA en un panel lateral. Lee la respuesta en streaming (SSE de Workers AI). */
export function Chat({
  abierto,
  onCambiar,
}: {
  abierto: boolean;
  onCambiar: (v: boolean) => void;
}) {
  const [mensajes, setMensajes] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes]);

  const enviar = async (contenido: string) => {
    if (!contenido.trim() || cargando) return;
    const nuevos: Msg[] = [...mensajes, { role: "user", content: contenido }];
    setMensajes([...nuevos, { role: "assistant", content: "" }]);
    setTexto("");
    setCargando(true);
    try {
      const res = await api("/chat", {
        method: "POST",
        body: JSON.stringify({ messages: nuevos }),
      });
      if (!res.ok || !res.body) {
        // 429 (cuota por hora) y otros errores traen un mensaje para mostrar.
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let respuesta = "";
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lineas = buffer.split("\n");
        buffer = lineas.pop() ?? "";
        for (const l of lineas) {
          const data = l.replace(/^data: /, "").trim();
          if (!data || data === "[DONE]") continue;
          try {
            respuesta += JSON.parse(data).response ?? "";
            setMensajes([...nuevos, { role: "assistant", content: respuesta }]);
          } catch {
            /* fragmento incompleto */
          }
        }
      }
    } catch (e) {
      setMensajes([
        ...nuevos,
        {
          role: "assistant",
          content:
            (e as Error).message ||
            "No pude responder ahora. Intenta de nuevo.",
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {!abierto && (
        <Button
          size="lg"
          className="fixed right-5 bottom-5 z-20 h-12 rounded-full px-5 shadow-lg"
          onClick={() => onCambiar(true)}
        >
          <MessageCircleIcon /> Asistente
        </Button>
      )}
      <Sheet open={abierto} onOpenChange={onCambiar}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                <BotIcon className="size-5" />
              </div>
              <div>
                <SheetTitle>Asistente DREA</SheetTitle>
                <SheetDescription>
                  Respuestas generadas con IA. Verifica los datos importantes.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {mensajes.length === 0 && (
              <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
                <p className="text-sm text-muted-foreground">
                  Hola, ¿en qué te ayudo? Conozco el catálogo de servicios y tus
                  solicitudes abiertas; menciona un código (SOL-…) para ver su
                  detalle.
                </p>
                {SUGERENCIAS.map((s) => (
                  <Button
                    key={s}
                    variant="outline"
                    size="sm"
                    className="h-auto w-full py-2 whitespace-normal"
                    onClick={() => enviar(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            )}
            {mensajes.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap",
                  m.role === "user"
                    ? "self-end rounded-br-sm bg-primary text-primary-foreground"
                    : "self-start rounded-bl-sm bg-muted",
                )}
              >
                {m.content || (
                  <span className="inline-flex gap-1">
                    <span className="size-1.5 animate-bounce rounded-full bg-current" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:150ms]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:300ms]" />
                  </span>
                )}
              </div>
            ))}
            <div ref={fin} />
          </div>
          <form
            className="flex gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              enviar(texto);
            }}
          >
            <Input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Escribe tu consulta"
              autoFocus
            />
            <Button
              size="icon"
              disabled={cargando || !texto.trim()}
              aria-label="Enviar"
            >
              <SendHorizontalIcon />
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
