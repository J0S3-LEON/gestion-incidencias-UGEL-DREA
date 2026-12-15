import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CircleAlertIcon,
  ClockIcon,
  ListChecksIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import { formatoFecha, semaforo } from "../lib/plazos";
import {
  ESTADOS_SOLICITUD,
  ESTADO_LABEL,
  PRIORIDAD_LABEL,
  TIPOS_SERVICIO,
  TIPO_LABEL,
  type EstadoSolicitud,
  type Institucion,
  type Servicio,
  type SolicitudItem,
  type Usuario,
} from "../lib/tipos";
import { BotonesExportar } from "./BotonesExportar";
import { SolicitudPanel } from "./SolicitudPanel";
import {
  Campo,
  DosLineas,
  Estado,
  FilaVacia,
  Modal,
  Paginacion,
  Seccion,
  Seleccion,
  errorDe,
  type Tono,
} from "./comun";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export const TONO_ESTADO: Record<EstadoSolicitud, Tono> = {
  REGISTRADA: "info",
  DERIVADA: "info",
  EN_ATENCION: "pendiente",
  OBSERVADA: "error",
  ATENDIDA: "ok",
  CERRADA: "neutro",
  ANULADA: "neutro",
};

export type VistaBandeja =
  "mias" | "por_derivar" | "asignadas" | "todas" | "vencidas" | "por_vencer";
type Vista = VistaBandeja;

/** Vistas de la bandeja según el rol (spec 05, HU-05.2). La primera es la inicial. */
function vistasDe(yo: Usuario): [Vista, string][] {
  switch (yo.rol) {
    case "DOCENTE":
      return [
        ["mias", "Mis solicitudes"],
        ["vencidas", "Vencidas"],
        ["por_vencer", "Por vencer"],
      ];
    case "DIRECTOR":
      return [
        ["mias", "Mis solicitudes"],
        ["todas", "De mi institución"],
        ["vencidas", "Vencidas"],
        ["por_vencer", "Por vencer"],
      ];
    case "ESPECIALISTA":
      return [
        ["asignadas", "Asignadas a mí"],
        ["todas", "De mi UGEL"],
        ["mias", "Registradas por mí"],
        ["vencidas", "Vencidas"],
        ["por_vencer", "Por vencer"],
      ];
    case "UGEL":
      return [
        ["por_derivar", "Por derivar"],
        ["asignadas", "Asignadas a mí"],
        ["todas", "De mi UGEL"],
        ["vencidas", "Vencidas"],
        ["por_vencer", "Por vencer"],
      ];
    default:
      return [
        ["por_derivar", "Por derivar (DREA)"],
        ["asignadas", "Asignadas a mí"],
        ["todas", "Todas"],
        ["vencidas", "Vencidas"],
        ["por_vencer", "Por vencer"],
      ];
  }
}

const COLUMNAS: Columna<SolicitudItem>[] = [
  { titulo: "Código", valor: (s) => s.codigo, ancho: 18 },
  { titulo: "Tipo", valor: (s) => TIPO_LABEL[s.tipo], ancho: 12 },
  { titulo: "Asunto", valor: (s) => s.asunto, ancho: 36 },
  { titulo: "Servicio", valor: (s) => s.servicio, ancho: 28 },
  { titulo: "Estado", valor: (s) => ESTADO_LABEL[s.estado], ancho: 12 },
  {
    titulo: "Prioridad",
    valor: (s) => PRIORIDAD_LABEL[s.prioridad],
    ancho: 10,
  },
  { titulo: "Institución", valor: (s) => s.institucion, ancho: 30 },
  { titulo: "UGEL", valor: (s) => s.ugel, ancho: 20 },
  { titulo: "Atiende", valor: (s) => s.instancia, ancho: 8 },
  { titulo: "Solicitante", valor: (s) => s.solicitante, ancho: 24 },
  { titulo: "Responsable", valor: (s) => s.responsable, ancho: 24 },
  { titulo: "Registrada", valor: (s) => s.creado_en, ancho: 18 },
  { titulo: "Fecha límite", valor: (s) => s.fecha_limite, ancho: 12 },
  { titulo: "Satisfacción", valor: (s) => s.satisfaccion, ancho: 10 },
];

const TONO_PRIORIDAD: Record<string, string> = {
  CRITICA: "text-red-700",
  ALTA: "text-amber-700",
  MEDIA: "text-muted-foreground",
  BAJA: "text-muted-foreground",
};

/** Spec 05: bandejas de solicitudes e incidencias. */
export function Solicitudes({
  yo,
  abrir,
  onAbierta,
  vistaInicial,
}: {
  yo: Usuario;
  abrir?: number | null;
  onAbierta?: () => void;
  vistaInicial?: string | null;
}) {
  const vistas = useMemo(() => vistasDe(yo), [yo]);
  const [vista, setVista] = useState<Vista>(
    vistas.find(([v]) => v === vistaInicial)?.[0] ?? vistas[0][0],
  );
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [tipo, setTipo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<SolicitudItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [hoy, setHoy] = useState(new Date().toISOString().slice(0, 10));
  const [nueva, setNueva] = useState(false);
  const [sel, setSel] = useState<number | null>(null);

  // Abrir una solicitud pedida desde fuera (por ejemplo, una notificación).
  useEffect(() => {
    if (abrir) {
      setSel(abrir);
      onAbierta?.();
    }
  }, [abrir, onAbierta]);

  const query = () =>
    new URLSearchParams({ vista, q, estado, tipo }).toString();
  const cargar = useCallback(async () => {
    const j = await api(`/solicitudes?${query()}&pagina=${pagina}`).then((r) =>
      r.json(),
    );
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    if (j.hoy) setHoy(j.hoy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista, q, estado, tipo, pagina]);
  useEffect(() => {
    const t = setTimeout(cargar, 250);
    return () => clearTimeout(t);
  }, [cargar]);

  const filtro =
    (set: (v: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      set(e.target.value);
      setPagina(1);
    };

  return (
    <>
      <Seccion
        titulo={
          <span className="flex items-center gap-2">
            Bandeja <Badge variant="secondary">{total}</Badge>
          </span>
        }
        descripcion="Solicitudes, consultas, quejas e incidencias de las instituciones educativas"
        acciones={
          <>
            <Button onClick={() => setNueva(true)}>
              <PlusIcon /> Nueva solicitud
            </Button>
            <BotonesExportar
              nombre={`solicitudes-${vista}`}
              titulo="Solicitudes e incidencias"
              columnas={COLUMNAS}
              obtener={() =>
                api(`/solicitudes/exportar?${query()}`).then((r) => r.json())
              }
            />
          </>
        }
      >
        <Tabs
          value={vista}
          onValueChange={(v) => {
            setVista(v as Vista);
            setPagina(1);
          }}
        >
          <TabsList className="flex-wrap">
            {vistas.map(([v, t]) => (
              <TabsTrigger key={v} value={v}>
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Buscar por código o asunto"
              value={q}
              onChange={filtro(setQ)}
            />
          </div>
          <Seleccion value={estado} onChange={filtro(setEstado)}>
            <NativeSelectOption value="">Todos los estados</NativeSelectOption>
            {ESTADOS_SOLICITUD.map((e) => (
              <NativeSelectOption key={e} value={e}>
                {ESTADO_LABEL[e]}
              </NativeSelectOption>
            ))}
          </Seleccion>
          <Seleccion value={tipo} onChange={filtro(setTipo)}>
            <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
            {TIPOS_SERVICIO.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {TIPO_LABEL[t]}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </div>
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Solicitud</TableHead>
                <TableHead>Institución</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Plazo</TableHead>
                <TableHead>Responsable</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {datos === null &&
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))}
              {datos?.length === 0 && (
                <FilaVacia
                  columnas={5}
                  titulo="No hay solicitudes en esta vista"
                  texto={
                    vista === "mias"
                      ? "Registra la primera con el botón Nueva solicitud."
                      : undefined
                  }
                />
              )}
              {datos?.map((s) => {
                const plazo = semaforo(s.fecha_limite, s.estado, hoy);
                return (
                  <TableRow
                    key={s.id}
                    className="cursor-pointer"
                    onClick={() => setSel(s.id)}
                  >
                    <TableCell className="max-w-80">
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{s.asunto}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {s.codigo} · {TIPO_LABEL[s.tipo]} ·{" "}
                          <span className={TONO_PRIORIDAD[s.prioridad]}>
                            prioridad{" "}
                            {PRIORIDAD_LABEL[s.prioridad].toLowerCase()}
                          </span>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-60">
                      <DosLineas
                        principal={s.institucion}
                        secundario={s.ugel}
                      />
                    </TableCell>
                    <TableCell>
                      <Estado tono={TONO_ESTADO[s.estado]}>
                        {ESTADO_LABEL[s.estado]}
                      </Estado>
                    </TableCell>
                    <TableCell>
                      <Estado tono={plazo.tono}>{plazo.texto}</Estado>
                    </TableCell>
                    <TableCell>
                      <DosLineas
                        principal={s.responsable ?? "Sin asignar"}
                        secundario={`Atiende la ${s.instancia}`}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Paginacion pagina={pagina} total={total} onCambiar={setPagina} />
      </Seccion>

      {nueva && (
        <NuevaSolicitud
          yo={yo}
          onCerrar={(id) => {
            setNueva(false);
            if (id) {
              cargar();
              setSel(id);
            }
          }}
        />
      )}
      {sel && (
        <SolicitudPanel
          id={sel}
          yo={yo}
          onCerrar={() => setSel(null)}
          onCambio={cargar}
        />
      )}
    </>
  );
}

/** HU-05.1: registrar una solicitud sobre un servicio del catálogo. */
function NuevaSolicitud({
  yo,
  onCerrar,
}: {
  yo: Usuario;
  onCerrar: (id?: number) => void;
}) {
  const propia = yo.rol === "DIRECTOR" || yo.rol === "DOCENTE";
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [ies, setIes] = useState<Institucion[]>([]);
  const [f, setF] = useState({
    servicio_id: "",
    institucion_id: "",
    asunto: "",
    descripcion: "",
  });
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    fetch("/api/publico/servicios")
      .then((r) => r.json())
      .then(setServicios);
    if (!propia) {
      const ugel =
        yo.rol === "UGEL" || yo.rol === "ESPECIALISTA" ? yo.ugel_id : "";
      api(`/catalogos/instituciones?ugel_id=${ugel ?? ""}`)
        .then((r) => r.json())
        .then(setIes);
    }
  }, [propia, yo.rol, yo.ugel_id]);

  const servicio = servicios.find((s) => String(s.id) === f.servicio_id);
  const campo =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  const enviar = async () => {
    setOcupado(true);
    setError("");
    setCampos({});
    const r = await api("/solicitudes", {
      method: "POST",
      body: JSON.stringify({
        ...f,
        servicio_id: Number(f.servicio_id),
        institucion_id: Number(f.institucion_id) || undefined,
      }),
    });
    setOcupado(false);
    if (r.ok) {
      const j = (await r.json()) as {
        id: number;
        codigo: string;
        fecha_limite: string;
      };
      avisar.exito(
        `Solicitud ${j.codigo} registrada`,
        `Fecha límite de atención: ${formatoFecha(j.fecha_limite)}`,
      );
      onCerrar(j.id);
      return;
    }
    const j = (await r
      .clone()
      .json()
      .catch(() => ({}))) as {
      campos?: Record<string, string>;
    };
    if (j.campos) setCampos(j.campos);
    else setError(await errorDe(r));
  };

  return (
    <Modal
      ancho="sm:max-w-2xl"
      titulo="Nueva solicitud"
      descripcion={
        propia
          ? `Se registrará para ${yo.institucion ?? "tu institución"}.`
          : "Elige el servicio y la institución que lo solicita."
      }
      onCerrar={() => onCerrar()}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar()}>
            Cancelar
          </Button>
          <Button disabled={ocupado} onClick={enviar}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Campo label="Servicio" error={campos.servicio_id}>
          <Seleccion value={f.servicio_id} onChange={campo("servicio_id")}>
            <NativeSelectOption value="">Selecciona…</NativeSelectOption>
            {TIPOS_SERVICIO.map((t) => (
              <optgroup key={t} label={`${TIPO_LABEL[t]}s`}>
                {servicios
                  .filter((s) => s.tipo === t)
                  .map((s) => (
                    <NativeSelectOption key={s.id} value={s.id}>
                      {s.nombre}
                    </NativeSelectOption>
                  ))}
              </optgroup>
            ))}
          </Seleccion>
        </Campo>
        {servicio && (
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1">
                <ClockIcon /> {servicio.plazo_dias} días hábiles
              </Badge>
              <Badge variant="outline">Atiende la {servicio.instancia}</Badge>
              {servicio.area && (
                <Badge variant="outline">{servicio.area}</Badge>
              )}
            </div>
            {servicio.requisitos.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 font-medium">
                  <ListChecksIcon className="size-4" /> Ten a la mano:
                </p>
                <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                  {servicio.requisitos.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {!propia && (
          <Campo label="Institución educativa" error={campos.institucion_id}>
            <Seleccion
              value={f.institucion_id}
              onChange={campo("institucion_id")}
            >
              <NativeSelectOption value="">Selecciona…</NativeSelectOption>
              {ies.map((i) => (
                <NativeSelectOption key={i.id} value={i.id}>
                  {i.codigo_modular} · {i.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        )}
        {propia && campos.institucion_id && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{campos.institucion_id}</AlertDescription>
          </Alert>
        )}
        <Campo label="Asunto" error={campos.asunto}>
          <Input
            value={f.asunto}
            maxLength={150}
            onChange={campo("asunto")}
            placeholder="Resume el pedido en una línea"
          />
        </Campo>
        <Campo label="Descripción" error={campos.descripcion}>
          <Textarea
            rows={5}
            maxLength={3000}
            value={f.descripcion}
            onChange={campo("descripcion")}
            placeholder="Detalla qué necesitas, desde cuándo ocurre y a quiénes afecta"
          />
        </Campo>
        <SugerirServicio
          asunto={f.asunto}
          descripcion={f.descripcion}
          actual={f.servicio_id}
          onUsar={(id) => setF((x) => ({ ...x, servicio_id: String(id) }))}
        />
      </div>
      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </Modal>
  );
}

/** Spec 10, HU-10.2: sugerencia del servicio a partir del texto. El usuario decide si la usa. */
function SugerirServicio({
  asunto,
  descripcion,
  actual,
  onUsar,
}: {
  asunto: string;
  descripcion: string;
  actual: string;
  onUsar: (id: number) => void;
}) {
  const [s, setS] = useState<{
    servicio_id: number | null;
    nombre?: string;
    motivo: string;
    fuente: "ia" | "reglas";
  } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const suficiente = `${asunto} ${descripcion}`.trim().length >= 15;

  const pedir = async () => {
    setOcupado(true);
    const r = await api("/asistente/sugerir-servicio", {
      method: "POST",
      body: JSON.stringify({ asunto, descripcion }),
    });
    setOcupado(false);
    if (r.ok) setS(await r.json());
    else avisar.error("No se pudo sugerir", await errorDe(r));
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          ¿No sabes qué servicio elegir? Describe el pedido y te sugerimos uno.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!suficiente || ocupado}
          onClick={pedir}
        >
          <SparklesIcon /> {ocupado ? "Analizando…" : "Sugerir servicio"}
        </Button>
      </div>
      {s && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium">
              {s.servicio_id ? s.nombre : "Sin coincidencia clara"}
            </p>
            <p className="text-xs text-muted-foreground">
              {s.motivo}
              {s.fuente === "reglas" && " (por palabras clave)"}
            </p>
          </div>
          {s.servicio_id &&
            (String(s.servicio_id) === actual ? (
              <Badge variant="secondary">Seleccionado</Badge>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => onUsar(s.servicio_id!)}
              >
                Usar este servicio
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
