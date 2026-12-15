import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRightIcon,
  Building2Icon,
  CalendarClockIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  MessageSquareWarningIcon,
  PlayIcon,
  RotateCcwIcon,
  SendIcon,
  SparklesIcon,
  StarIcon,
  UserCheckIcon,
  XCircleIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import { formatoFecha, formatoFechaHora, semaforo } from "../lib/plazos";
import {
  ESTADO_LABEL,
  PRIORIDADES,
  PRIORIDAD_LABEL,
  ROL_LABEL,
  TIPO_LABEL,
  type AccionSolicitud,
  type EventoSolicitud,
  type Rol,
  type SolicitudDetalle,
  type Usuario,
} from "../lib/tipos";
import { Campo, Estado, Seleccion, errorDe } from "./comun";
import { TONO_ESTADO } from "./Solicitudes";
import { Evidencias } from "./Evidencias";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

/** Texto, ícono y estilo de cada acción del flujo (spec 05, sección 3). */
const ACCION: Record<
  AccionSolicitud,
  {
    boton: string;
    icono: typeof SendIcon;
    variante: "default" | "outline" | "destructive";
    campo?: {
      nombre: "comentario" | "respuesta" | "motivo";
      label: string;
      placeholder: string;
    };
    exito: string;
  }
> = {
  derivar: {
    boton: "Derivar",
    icono: UserCheckIcon,
    variante: "default",
    exito: "Solicitud derivada",
  },
  iniciar: {
    boton: "Iniciar atención",
    icono: PlayIcon,
    variante: "default",
    exito: "Atención iniciada",
  },
  atender: {
    boton: "Responder",
    icono: CheckCircle2Icon,
    variante: "default",
    campo: {
      nombre: "respuesta",
      label: "Respuesta al solicitante",
      placeholder: "Qué se hizo o qué se resolvió",
    },
    exito: "Respuesta enviada",
  },
  observar: {
    boton: "Observar",
    icono: MessageSquareWarningIcon,
    variante: "outline",
    campo: {
      nombre: "comentario",
      label: "¿Qué información falta?",
      placeholder: "Ej.: Adjunte el inventario de mobiliario",
    },
    exito: "Solicitud observada",
  },
  escalar: {
    boton: "Escalar a la DREA",
    icono: ArrowUpRightIcon,
    variante: "outline",
    campo: {
      nombre: "comentario",
      label: "¿Por qué se escala?",
      placeholder: "Ej.: Requiere presupuesto regional",
    },
    exito: "Escalada a la DREA",
  },
  subsanar: {
    boton: "Subsanar",
    icono: SendIcon,
    variante: "default",
    campo: {
      nombre: "comentario",
      label: "¿Cómo subsanaste la observación?",
      placeholder: "Describe la información que agregas",
    },
    exito: "Observación subsanada",
  },
  cerrar: {
    boton: "Conforme, cerrar",
    icono: CheckCircle2Icon,
    variante: "default",
    exito: "Solicitud cerrada",
  },
  reabrir: {
    boton: "No conforme",
    icono: RotateCcwIcon,
    variante: "outline",
    campo: {
      nombre: "comentario",
      label: "¿Por qué no estás conforme?",
      placeholder: "Explica qué falta resolver",
    },
    exito: "Solicitud reabierta",
  },
  anular: {
    boton: "Anular",
    icono: XCircleIcon,
    variante: "destructive",
    campo: {
      nombre: "motivo",
      label: "Motivo de la anulación",
      placeholder: "Ej.: Se registró por error",
    },
    exito: "Solicitud anulada",
  },
};

const ACCION_HISTORIAL: Record<string, string> = {
  crear: "Registró la solicitud",
  derivar: "Derivó",
  escalar: "Escaló a la DREA",
  iniciar: "Inició la atención",
  observar: "Observó",
  subsanar: "Subsanó la observación",
  atender: "Respondió",
  cerrar: "Cerró la solicitud",
  reabrir: "No conforme: reabrió",
  anular: "Anuló",
  comentar: "Comentó",
  adjuntar: "Adjuntó una evidencia",
};

/** Detalle de una solicitud en un panel lateral (spec 05, HU-05.3 a HU-05.6). */
export function SolicitudPanel({
  id,
  yo,
  onCerrar,
  onCambio,
  extra,
}: {
  id: number;
  yo: Usuario;
  onCerrar: () => void;
  onCambio: () => void;
  /** Secciones adicionales (comentarios, evidencias) de las specs 06 y 08. */
  extra?: (s: SolicitudDetalle, recargar: () => void) => ReactNode;
}) {
  const [s, setS] = useState<SolicitudDetalle | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const r = await api(`/solicitudes/${id}`);
    if (r.ok) setS(await r.json());
    else setError(await errorDe(r, "No se pudo cargar la solicitud"));
  }, [id]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const plazo = s && semaforo(s.fecha_limite, s.estado, s.hoy);

  return (
    <Sheet open onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-b">
          {s ? (
            <>
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <Estado tono={TONO_ESTADO[s.estado]}>
                  {ESTADO_LABEL[s.estado]}
                </Estado>
                {plazo && <Estado tono={plazo.tono}>{plazo.texto}</Estado>}
                <span className="text-xs text-muted-foreground">
                  {s.codigo}
                </span>
              </div>
              <SheetTitle className="text-lg leading-snug">
                {s.asunto}
              </SheetTitle>
              <SheetDescription>
                {TIPO_LABEL[s.tipo]} · {s.servicio ?? "Sin servicio"}
              </SheetDescription>
            </>
          ) : (
            <>
              <SheetTitle>Solicitud</SheetTitle>
              <Skeleton className="h-5 w-2/3" />
            </>
          )}
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {!s && !error && <Skeleton className="h-60 w-full" />}
          {s && (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-4 text-sm">
                <Dato etiqueta="Institución" icono={Building2Icon}>
                  {s.institucion}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {s.codigo_modular} · {s.ugel}
                  </span>
                </Dato>
                <Dato etiqueta="Fecha límite" icono={CalendarClockIcon}>
                  {s.fecha_limite ? formatoFecha(s.fecha_limite) : "—"}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {s.plazo_dias ? `${s.plazo_dias} días hábiles` : ""}
                  </span>
                </Dato>
                <Dato etiqueta="Solicitante">{s.solicitante}</Dato>
                <Dato etiqueta="Responsable">
                  {s.responsable ?? "Sin asignar"}
                  <span className="block text-xs font-normal text-muted-foreground">
                    Atiende la {s.instancia}
                    {s.area ? ` · ${s.area}` : ""}
                  </span>
                </Dato>
                <Dato etiqueta="Prioridad">{PRIORIDAD_LABEL[s.prioridad]}</Dato>
                {s.satisfaccion && (
                  <Dato etiqueta="Satisfacción">
                    <Estrellas valor={s.satisfaccion} />
                  </Dato>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <h4 className="text-sm font-medium">Descripción</h4>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {s.descripcion}
                </p>
              </div>

              {s.respuesta && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle2Icon />
                  <AlertTitle>Respuesta</AlertTitle>
                  <AlertDescription className="whitespace-pre-wrap text-emerald-900/80">
                    {s.respuesta}
                  </AlertDescription>
                </Alert>
              )}

              {s.acciones.length > 0 && (
                <Acciones
                  s={s}
                  yo={yo}
                  onHecho={() => {
                    cargar();
                    onCambio();
                  }}
                />
              )}

              <ResumenIA id={s.id} actualizado={s.actualizado_en} />
              <Evidencias destino={{ solicitud_id: s.id }} onCambio={cargar} />
              {extra?.(s, cargar)}

              <Separator />
              <Historial eventos={s.historial} />
              {s.puede_comentar && (
                <Comentar
                  id={s.id}
                  onHecho={() => {
                    cargar();
                    onCambio();
                  }}
                />
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Dato({
  etiqueta,
  icono: Icono,
  children,
}: {
  etiqueta: string;
  icono?: typeof SendIcon;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        {Icono && <Icono className="size-3.5" />} {etiqueta}
      </p>
      <div className="font-medium">{children}</div>
    </div>
  );
}

function Estrellas({
  valor,
  onCambiar,
}: {
  valor: number;
  onCambiar?: (v: number) => void;
}) {
  return (
    <span
      className="inline-flex gap-0.5"
      role={onCambiar ? "radiogroup" : undefined}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onCambiar}
          aria-label={`${n} de 5`}
          onClick={() => onCambiar?.(n)}
          className="disabled:cursor-default"
        >
          <StarIcon
            className={cn(
              onCambiar ? "size-7" : "size-4",
              n <= valor
                ? "fill-amber-400 text-amber-400"
                : "text-muted-foreground/40",
            )}
          />
        </button>
      ))}
    </span>
  );
}

/** Botones de las acciones permitidas y el formulario de la elegida. */
function Acciones({
  s,
  yo,
  onHecho,
}: {
  s: SolicitudDetalle;
  yo: Usuario;
  onHecho: () => void;
}) {
  const [activa, setActiva] = useState<AccionSolicitud | null>(null);
  const [texto, setTexto] = useState("");
  const [responsables, setResponsables] = useState<
    { id: number; nombres: string; rol: Rol }[]
  >([]);
  const [responsable, setResponsable] = useState("");
  const [prioridad, setPrioridad] = useState<string>(s.prioridad);
  const [estrellas, setEstrellas] = useState(0);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (activa === "derivar" && !responsables.length)
      api(`/solicitudes/${s.id}/responsables`)
        .then((r) => r.json())
        .then(setResponsables);
  }, [activa, s.id, responsables.length]);

  const elegir = (a: AccionSolicitud) => {
    setActiva(activa === a ? null : a);
    setTexto("");
    setError("");
  };

  const enviar = async () => {
    if (!activa) return;
    const def = ACCION[activa];
    const body: Record<string, unknown> = {};
    if (def.campo) body[def.campo.nombre] = texto;
    if (activa === "derivar") {
      body.responsable_id = Number(responsable);
      body.prioridad = prioridad;
      if (texto) body.comentario = texto;
    }
    if (activa === "cerrar") {
      body.satisfaccion = estrellas;
      if (texto) body.comentario = texto;
    }
    setOcupado(true);
    setError("");
    const r = await api(`/solicitudes/${s.id}/${activa}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    setOcupado(false);
    if (r.ok) {
      avisar.exito(def.exito, s.codigo);
      setActiva(null);
      onHecho();
    } else setError(await errorDe(r));
  };

  // Atajo: "iniciar" no necesita formulario.
  const directa = (a: AccionSolicitud) => a === "iniciar";
  const def = activa ? ACCION[activa] : null;
  const listo =
    !!activa &&
    (activa === "derivar"
      ? !!responsable
      : activa === "cerrar"
        ? estrellas > 0
        : !def?.campo || texto.trim().length >= 5);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
      <h4 className="text-sm font-medium">
        {yo.id === s.solicitante_id || s.acciones.includes("cerrar")
          ? "¿Qué deseas hacer?"
          : "Acciones"}
      </h4>
      <div className="flex flex-wrap gap-2">
        {s.acciones.map((a) => {
          const d = ACCION[a];
          const Icono = d.icono;
          return (
            <Button
              key={a}
              size="sm"
              variant={activa === a ? "default" : d.variante}
              disabled={ocupado}
              onClick={() => (directa(a) ? enviarDirecta(a) : elegir(a))}
            >
              <Icono /> {d.boton}
            </Button>
          );
        })}
      </div>

      {activa && !directa(activa) && (
        <div className="flex flex-col gap-3">
          {activa === "derivar" && (
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <Campo label="Responsable">
                <Seleccion
                  value={responsable}
                  onChange={(e) => setResponsable(e.target.value)}
                >
                  <NativeSelectOption value="">Selecciona…</NativeSelectOption>
                  {responsables.map((u) => (
                    <NativeSelectOption key={u.id} value={u.id}>
                      {u.nombres} ({ROL_LABEL[u.rol]})
                    </NativeSelectOption>
                  ))}
                </Seleccion>
              </Campo>
              <Campo label="Prioridad">
                <Seleccion
                  value={prioridad}
                  onChange={(e) => setPrioridad(e.target.value)}
                >
                  {PRIORIDADES.map((p) => (
                    <NativeSelectOption key={p} value={p}>
                      {PRIORIDAD_LABEL[p]}
                    </NativeSelectOption>
                  ))}
                </Seleccion>
              </Campo>
            </div>
          )}
          {activa === "cerrar" && (
            <Campo label="¿Cómo calificas la atención?">
              <Estrellas valor={estrellas} onCambiar={setEstrellas} />
            </Campo>
          )}
          <Campo
            label={
              def?.campo?.label ??
              (activa === "derivar"
                ? "Indicaciones (opcional)"
                : "Comentario (opcional)")
            }
          >
            <Textarea
              rows={3}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={def?.campo?.placeholder}
            />
          </Campo>
          <div className="flex gap-2">
            <Button
              variant={
                def?.variante === "destructive" ? "destructive" : "default"
              }
              disabled={!listo || ocupado}
              onClick={enviar}
            >
              Confirmar: {def?.boton.toLowerCase()}
            </Button>
            <Button variant="ghost" onClick={() => setActiva(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );

  async function enviarDirecta(a: AccionSolicitud) {
    setOcupado(true);
    setError("");
    const r = await api(`/solicitudes/${s.id}/${a}`, {
      method: "POST",
      body: "{}",
    });
    setOcupado(false);
    setActiva(null);
    if (r.ok) {
      avisar.exito(ACCION[a].exito, s.codigo);
      onHecho();
    } else setError(await errorDe(r));
  }
}

function Historial({ eventos }: { eventos: EventoSolicitud[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h4 className="text-sm font-medium">Historial</h4>
      <ol className="relative ml-1.5 flex flex-col gap-4 border-l pl-5">
        {eventos.map((h, i) => (
          <li key={i} className="relative text-sm">
            <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-primary" />
            <p>
              <span className="font-medium">
                {ACCION_HISTORIAL[h.accion] ?? h.accion}
              </span>
              {typeof h.detalle?.archivo === "string" && (
                <span>: {h.detalle.archivo}</span>
              )}
              {typeof h.detalle?.responsable === "string" && (
                <span> a {h.detalle.responsable}</span>
              )}
              <span className="text-muted-foreground">
                {" "}
                · {h.usuario} ({ROL_LABEL[h.rol]})
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {formatoFechaHora(h.creado_en)}
              {h.estado_antes && h.estado_antes !== h.estado_nuevo
                ? ` · ${ESTADO_LABEL[h.estado_antes]} → ${ESTADO_LABEL[h.estado_nuevo]}`
                : ""}
            </p>
            {h.comentario && (
              <p className="mt-1 rounded-md bg-muted/60 px-3 py-2 whitespace-pre-wrap">
                {h.comentario}
              </p>
            )}
            {typeof h.detalle?.satisfaccion === "number" && (
              <div className="mt-1">
                <Estrellas valor={h.detalle.satisfaccion} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Comentario sin cambio de estado (spec 06, HU-06.3). */
function Comentar({ id, onHecho }: { id: number; onHecho: () => void }) {
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    setOcupado(true);
    const r = await api(`/solicitudes/${id}/comentarios`, {
      method: "POST",
      body: JSON.stringify({ comentario: texto }),
    });
    setOcupado(false);
    if (r.ok) {
      setTexto("");
      avisar.exito("Comentario enviado", "Se avisó a la otra parte.");
      onHecho();
    } else avisar.error("No se pudo comentar", await errorDe(r));
  };
  return (
    <div className="flex flex-col gap-2">
      <Textarea
        rows={2}
        maxLength={2000}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Escribe un comentario para el solicitante o el responsable…"
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            (e.ctrlKey || e.metaKey) &&
            texto.trim().length >= 2
          )
            enviar();
        }}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          Ctrl + Enter para enviar
        </span>
        <Button
          size="sm"
          disabled={ocupado || texto.trim().length < 2}
          onClick={enviar}
        >
          <SendIcon /> Comentar
        </Button>
      </div>
    </div>
  );
}

/** Spec 10, HU-10.3: resumen de la solicitud generado con IA. */
function ResumenIA({ id, actualizado }: { id: number; actualizado: string }) {
  const [resumen, setResumen] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Si la solicitud cambia, el resumen anterior ya no vale.
  useEffect(() => setResumen(null), [id, actualizado]);
  const pedir = async () => {
    setOcupado(true);
    const r = await api(`/asistente/solicitudes/${id}/resumen`, {
      method: "POST",
    });
    setOcupado(false);
    if (r.ok) setResumen(((await r.json()) as { resumen: string }).resumen);
    else avisar.error("No se pudo resumir", await errorDe(r));
  };
  if (!resumen)
    return (
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={ocupado}
        onClick={pedir}
      >
        <SparklesIcon /> {ocupado ? "Resumiendo…" : "Resumir con IA"}
      </Button>
    );
  return (
    <Alert className="border-violet-200 bg-violet-50 text-violet-950">
      <SparklesIcon />
      <AlertTitle>Resumen generado con IA</AlertTitle>
      <AlertDescription className="whitespace-pre-wrap text-violet-950/80">
        {resumen}
        <span className="mt-1 block text-xs">
          Verifica los datos importantes en el historial.
        </span>
      </AlertDescription>
    </Alert>
  );
}
