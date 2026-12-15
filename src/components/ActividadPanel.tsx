import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Building2Icon,
  CalendarIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  ClipboardCheckIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import { formatoFecha } from "../lib/plazos";
import {
  TIPO_ACTIVIDAD_LABEL,
  type ActividadDetalle,
  type Usuario,
} from "../lib/tipos";
import { COLOR_TIPO, estadoVisible } from "./Actividades";
import { Campo, Estado, errorDe } from "./comun";
import { Evidencias } from "./Evidencias";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface NuevoCompromiso {
  descripcion: string;
  responsable: string;
  fecha_limite: string;
}
const vacio = (): NuevoCompromiso => ({
  descripcion: "",
  responsable: "",
  fecha_limite: "",
});

/** Detalle de una actividad (spec 07, HU-07.3 a HU-07.5). */
export function ActividadPanel({
  id,
  yo,
  onCerrar,
  onCambio,
  onEditar,
  extra,
}: {
  id: number;
  yo: Usuario;
  onCerrar: () => void;
  onCambio: () => void;
  onEditar: (a: ActividadDetalle) => void;
  /** Sección de evidencias (spec 08). */
  extra?: (a: ActividadDetalle) => ReactNode;
}) {
  const [a, setA] = useState<ActividadDetalle | null>(null);
  const [error, setError] = useState("");
  const [modo, setModo] = useState<"" | "ejecutar" | "cancelar">("");

  const cargar = useCallback(async () => {
    const r = await api(`/actividades/${id}`);
    if (r.ok) setA(await r.json());
    else setError(await errorDe(r, "No se pudo cargar la actividad"));
  }, [id]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const hecho = () => {
    setModo("");
    cargar();
    onCambio();
  };
  const e = a && estadoVisible(a, a.hoy);
  const programada = a?.estado === "PROGRAMADA";

  return (
    <Sheet open onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-b">
          {a && e ? (
            <>
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <span
                  className={cn(
                    "rounded border px-2 py-0.5 text-xs",
                    COLOR_TIPO[a.tipo],
                  )}
                >
                  {TIPO_ACTIVIDAD_LABEL[a.tipo]}
                </span>
                <Estado tono={e.tono}>{e.texto}</Estado>
              </div>
              <SheetTitle className="text-lg leading-snug">
                {a.titulo}
              </SheetTitle>
              <SheetDescription>
                Programada para el {formatoFecha(a.fecha_programada)} · a cargo
                de {a.responsable}
              </SheetDescription>
            </>
          ) : (
            <>
              <SheetTitle>Actividad</SheetTitle>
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
          {!a && !error && <Skeleton className="h-60 w-full" />}
          {a && (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-4 text-sm">
                <Dato etiqueta="Institución" icono={Building2Icon}>
                  {a.institucion ??
                    (a.ugel ? `Toda la ${a.ugel}` : "Alcance regional")}
                  {a.codigo_modular && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {a.codigo_modular} · {a.ugel}
                    </span>
                  )}
                </Dato>
                <Dato etiqueta="Fecha" icono={CalendarIcon}>
                  {formatoFecha(a.fecha_programada)}
                  {a.fecha_ejecucion && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      Ejecutada el {formatoFecha(a.fecha_ejecucion)}
                    </span>
                  )}
                </Dato>
                {a.participantes !== null && (
                  <Dato etiqueta="Participantes" icono={UsersIcon}>
                    {a.participantes}
                  </Dato>
                )}
                {a.solicitud_codigo && (
                  <Dato etiqueta="Solicitud de origen">
                    {a.solicitud_codigo}
                  </Dato>
                )}
                {a.creado_por && (
                  <Dato etiqueta="Programada por">{a.creado_por}</Dato>
                )}
              </div>

              {a.objetivo && (
                <div className="flex flex-col gap-1.5">
                  <h4 className="text-sm font-medium">Objetivo</h4>
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {a.objetivo}
                  </p>
                </div>
              )}

              {a.estado === "CANCELADA" && (
                <Alert>
                  <XCircleIcon />
                  <AlertTitle>Cancelada</AlertTitle>
                  <AlertDescription>{a.motivo_cancelacion}</AlertDescription>
                </Alert>
              )}

              {a.resultados && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle2Icon />
                  <AlertTitle>Resultados</AlertTitle>
                  <AlertDescription className="whitespace-pre-wrap text-emerald-900/80">
                    {a.resultados}
                  </AlertDescription>
                </Alert>
              )}

              {a.puede_gestionar && programada && modo === "" && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setModo("ejecutar")}>
                    <ClipboardCheckIcon /> Registrar ejecución
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditar(a)}
                  >
                    <PencilIcon /> Editar o reprogramar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setModo("cancelar")}
                  >
                    <XCircleIcon /> Cancelar actividad
                  </Button>
                </div>
              )}
              {modo === "ejecutar" && (
                <Ejecutar
                  a={a}
                  onHecho={hecho}
                  onCancelar={() => setModo("")}
                />
              )}
              {modo === "cancelar" && (
                <Cancelar
                  a={a}
                  onHecho={hecho}
                  onCancelar={() => setModo("")}
                />
              )}

              {a.estado === "EJECUTADA" && (
                <Compromisos a={a} onCambio={hecho} />
              )}

              <Evidencias destino={{ actividad_id: a.id }} />
              {extra?.(a)}
            </>
          )}
        </div>
        {a &&
          !a.puede_gestionar &&
          yo.rol !== "DIRECTOR" &&
          yo.rol !== "DOCENTE" && (
            <p className="border-t p-3 text-xs text-muted-foreground">
              Solo el responsable o la UGEL pueden modificar esta actividad.
            </p>
          )}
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
  icono?: typeof CalendarIcon;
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

/** HU-07.3 */
function Ejecutar({
  a,
  onHecho,
  onCancelar,
}: {
  a: ActividadDetalle;
  onHecho: () => void;
  onCancelar: () => void;
}) {
  const [f, setF] = useState({
    fecha_ejecucion: a.fecha_programada <= a.hoy ? a.fecha_programada : a.hoy,
    resultados: "",
    participantes: "",
  });
  const [compromisos, setCompromisos] = useState<NuevoCompromiso[]>([]);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  const enviar = async () => {
    setOcupado(true);
    setCampos({});
    const r = await api(`/actividades/${a.id}/ejecutar`, {
      method: "POST",
      body: JSON.stringify({
        ...f,
        participantes:
          f.participantes === "" ? undefined : Number(f.participantes),
        compromisos: compromisos.filter((c) => c.descripcion.trim()),
      }),
    });
    setOcupado(false);
    if (r.ok) {
      avisar.exito("Ejecución registrada", a.titulo);
      onHecho();
      return;
    }
    const j = (await r
      .clone()
      .json()
      .catch(() => ({}))) as { campos?: Record<string, string> };
    if (j.campos) setCampos(j.campos);
    else avisar.error("No se pudo registrar", await errorDe(r));
  };

  const cambiar = (i: number, k: keyof NuevoCompromiso, v: string) =>
    setCompromisos((l) => l.map((c, j) => (j === i ? { ...c, [k]: v } : c)));

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
      <h4 className="text-sm font-medium">Registrar ejecución</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Fecha de ejecución" error={campos.fecha_ejecucion}>
          <Input
            type="date"
            max={a.hoy}
            value={f.fecha_ejecucion}
            onChange={(e) => setF({ ...f, fecha_ejecucion: e.target.value })}
          />
        </Campo>
        <Campo label="Participantes" error={campos.participantes}>
          <Input
            type="number"
            min={0}
            value={f.participantes}
            onChange={(e) => setF({ ...f, participantes: e.target.value })}
          />
        </Campo>
      </div>
      <Campo label="Resultados" error={campos.resultados}>
        <Textarea
          rows={5}
          maxLength={5000}
          value={f.resultados}
          onChange={(e) => setF({ ...f, resultados: e.target.value })}
          placeholder="Qué se observó, qué se trabajó y con qué resultados"
        />
      </Campo>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-medium">Compromisos de la institución</h5>
          <Button
            size="sm"
            variant="outline"
            disabled={compromisos.length >= 20}
            onClick={() => setCompromisos((l) => [...l, vacio()])}
          >
            <PlusIcon /> Agregar
          </Button>
        </div>
        {campos.compromisos && (
          <p className="text-sm text-destructive">{campos.compromisos}</p>
        )}
        {compromisos.map((c, i) => (
          <div
            key={i}
            className="grid gap-2 rounded-md border bg-background p-2 sm:grid-cols-[1fr_auto]"
          >
            <div className="grid gap-2">
              <Input
                placeholder="Compromiso"
                value={c.descripcion}
                maxLength={500}
                onChange={(e) => cambiar(i, "descripcion", e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Responsable en la IE"
                  value={c.responsable}
                  onChange={(e) => cambiar(i, "responsable", e.target.value)}
                />
                <Input
                  type="date"
                  aria-label="Fecha límite"
                  value={c.fecha_limite}
                  onChange={(e) => cambiar(i, "fecha_limite", e.target.value)}
                />
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Quitar compromiso"
              onClick={() => setCompromisos((l) => l.filter((_, j) => j !== i))}
            >
              <Trash2Icon />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button disabled={ocupado} onClick={enviar}>
          Registrar
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

/** HU-07.5 */
function Cancelar({
  a,
  onHecho,
  onCancelar,
}: {
  a: ActividadDetalle;
  onHecho: () => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    setOcupado(true);
    const r = await api(`/actividades/${a.id}/cancelar`, {
      method: "POST",
      body: JSON.stringify({ motivo }),
    });
    setOcupado(false);
    if (r.ok) {
      avisar.exito("Actividad cancelada", "Se avisó a la institución.");
      onHecho();
    } else avisar.error("No se pudo cancelar", await errorDe(r));
  };
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
      <Campo label="Motivo de la cancelación">
        <Textarea
          rows={2}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
      </Campo>
      <div className="flex gap-2">
        <Button
          variant="destructive"
          disabled={ocupado || motivo.trim().length < 5}
          onClick={enviar}
        >
          Confirmar cancelación
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          Volver
        </Button>
      </div>
    </div>
  );
}

/** HU-07.4 */
function Compromisos({
  a,
  onCambio,
}: {
  a: ActividadDetalle;
  onCambio: () => void;
}) {
  const [nuevo, setNuevo] = useState<NuevoCompromiso | null>(null);
  const total = a.compromisos.length;
  const cumplidos = a.compromisos.filter((c) => c.cumplido).length;

  const marcar = async (cid: number, cumplido: boolean) => {
    const r = await api(`/actividades/${a.id}/compromisos/${cid}`, {
      method: "PATCH",
      body: JSON.stringify({ cumplido }),
    });
    if (r.ok) onCambio();
    else avisar.error("No se pudo actualizar", await errorDe(r));
  };
  const agregar = async () => {
    const r = await api(`/actividades/${a.id}/compromisos`, {
      method: "POST",
      body: JSON.stringify(nuevo),
    });
    if (r.ok) {
      setNuevo(null);
      onCambio();
    } else avisar.error("No se pudo agregar", await errorDe(r));
  };

  return (
    <div className="flex flex-col gap-3">
      <Separator />
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">
          Compromisos{" "}
          {total > 0 && (
            <span className="font-normal text-muted-foreground">
              · {cumplidos} de {total} cumplidos
            </span>
          )}
        </h4>
        {a.puede_gestionar && !nuevo && (
          <Button size="sm" variant="outline" onClick={() => setNuevo(vacio())}>
            <PlusIcon /> Agregar
          </Button>
        )}
      </div>
      {total > 0 && (
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${(cumplidos / total) * 100}%` }}
          />
        </div>
      )}
      {total === 0 && !nuevo && (
        <p className="text-sm text-muted-foreground">
          No se registraron compromisos.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {a.compromisos.map((c) => (
          <li
            key={c.id}
            className="flex items-start gap-3 rounded-md border p-3 text-sm"
          >
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-emerald-600"
              checked={!!c.cumplido}
              disabled={!a.puede_gestionar}
              onChange={(e) => marcar(c.id, e.target.checked)}
              aria-label={`Cumplido: ${c.descripcion}`}
            />
            <div className="flex-1">
              <p
                className={cn(
                  c.cumplido && "text-muted-foreground line-through",
                )}
              >
                {c.descripcion}
              </p>
              <p className="text-xs text-muted-foreground">
                {[
                  c.responsable,
                  c.fecha_limite && `hasta el ${formatoFecha(c.fecha_limite)}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Sin responsable ni fecha"}
              </p>
            </div>
            {!c.cumplido && c.fecha_limite && c.fecha_limite < a.hoy && (
              <Estado tono="error">Vencido</Estado>
            )}
          </li>
        ))}
      </ul>
      {nuevo && (
        <div className="grid gap-2 rounded-md border p-3">
          <Input
            placeholder="Compromiso"
            value={nuevo.descripcion}
            onChange={(e) =>
              setNuevo({ ...nuevo, descripcion: e.target.value })
            }
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Responsable en la IE"
              value={nuevo.responsable}
              onChange={(e) =>
                setNuevo({ ...nuevo, responsable: e.target.value })
              }
            />
            <Input
              type="date"
              aria-label="Fecha límite"
              value={nuevo.fecha_limite}
              onChange={(e) =>
                setNuevo({ ...nuevo, fecha_limite: e.target.value })
              }
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={nuevo.descripcion.trim().length < 5}
              onClick={agregar}
            >
              Guardar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setNuevo(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
