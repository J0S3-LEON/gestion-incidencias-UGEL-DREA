import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import type { Columna } from "../lib/exportar";
import { formatoFecha } from "../lib/plazos";
import {
  ESTADO_ACTIVIDAD_LABEL,
  TIPOS_ACTIVIDAD,
  TIPO_ACTIVIDAD_LABEL,
  type ActividadDetalle,
  type ActividadItem,
  type EstadoActividad,
  type Institucion,
  type Rol,
  type TipoActividad,
  type Ugel,
  type Usuario,
} from "../lib/tipos";
import { ActividadPanel } from "./ActividadPanel";
import { BotonesExportar } from "./BotonesExportar";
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
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

export const PLANIFICAN: Rol[] = ["ADMIN", "DREA", "UGEL", "ESPECIALISTA"];

export const COLOR_TIPO: Record<TipoActividad, string> = {
  VISITA: "bg-sky-100 text-sky-800 border-sky-200",
  CAPACITACION: "bg-violet-100 text-violet-800 border-violet-200",
  REUNION: "bg-amber-100 text-amber-800 border-amber-200",
  ASISTENCIA_TECNICA: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

/** Estado visible: una programada con fecha pasada está pendiente de registro (HU-07.2). */
export function estadoVisible(
  a: Pick<ActividadItem, "estado" | "fecha_programada">,
  hoy: string,
): { tono: Tono; texto: string } {
  if (a.estado === "PROGRAMADA" && a.fecha_programada < hoy)
    return { tono: "error", texto: "Pendiente de registro" };
  const tono: Record<EstadoActividad, Tono> = {
    PROGRAMADA: "info",
    EJECUTADA: "ok",
    CANCELADA: "neutro",
  };
  return { tono: tono[a.estado], texto: ESTADO_ACTIVIDAD_LABEL[a.estado] };
}

const COLUMNAS: Columna<ActividadItem>[] = [
  { titulo: "Fecha programada", valor: (a) => a.fecha_programada, ancho: 14 },
  { titulo: "Tipo", valor: (a) => TIPO_ACTIVIDAD_LABEL[a.tipo], ancho: 16 },
  { titulo: "Título", valor: (a) => a.titulo, ancho: 36 },
  {
    titulo: "Estado",
    valor: (a) => ESTADO_ACTIVIDAD_LABEL[a.estado],
    ancho: 12,
  },
  { titulo: "Institución", valor: (a) => a.institucion ?? "—", ancho: 30 },
  { titulo: "UGEL", valor: (a) => a.ugel ?? "Regional", ancho: 20 },
  { titulo: "Responsable", valor: (a) => a.responsable, ancho: 24 },
  { titulo: "Ejecutada", valor: (a) => a.fecha_ejecucion, ancho: 12 },
  { titulo: "Participantes", valor: (a) => a.participantes, ancho: 12 },
  {
    titulo: "Compromisos cumplidos",
    valor: (a) =>
      a.compromisos_total
        ? `${a.compromisos_cumplidos}/${a.compromisos_total}`
        : "",
    ancho: 14,
  },
];

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Spec 07: agenda de actividades de supervisión. */
export function Actividades({
  yo,
  abrir,
  onAbierta,
}: {
  yo: Usuario;
  abrir?: number | null;
  onAbierta?: () => void;
}) {
  const [modo, setModo] = useState<"calendario" | "lista">("calendario");
  const [sel, setSel] = useState<number | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [editando, setEditando] = useState<ActividadDetalle | null>(null);
  const [version, setVersion] = useState(0);
  const recargar = () => setVersion((v) => v + 1);

  useEffect(() => {
    if (abrir) {
      setSel(abrir);
      onAbierta?.();
    }
  }, [abrir, onAbierta]);

  const planifica = PLANIFICAN.includes(yo.rol);

  return (
    <>
      <Tabs value={modo} onValueChange={(v) => setModo(v as typeof modo)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="calendario">
              <CalendarDaysIcon /> Calendario
            </TabsTrigger>
            <TabsTrigger value="lista">
              <ListIcon /> Lista
            </TabsTrigger>
          </TabsList>
          {planifica && (
            <Button onClick={() => setNueva("")}>
              <PlusIcon /> Programar actividad
            </Button>
          )}
        </div>
      </Tabs>
      {modo === "calendario" ? (
        <Calendario
          version={version}
          onAbrir={setSel}
          onNueva={planifica ? (f) => setNueva(f) : undefined}
        />
      ) : (
        <Lista version={version} onAbrir={setSel} />
      )}
      {nueva !== null && (
        <EditarActividad
          yo={yo}
          fechaInicial={nueva}
          onCerrar={(id) => {
            setNueva(null);
            if (id) {
              recargar();
              setSel(id);
            }
          }}
        />
      )}
      {sel && (
        <ActividadPanel
          id={sel}
          yo={yo}
          onCerrar={() => setSel(null)}
          onCambio={recargar}
          onEditar={(a) => {
            setSel(null);
            setEditando(a);
          }}
        />
      )}
      {editando && (
        <EditarActividad
          yo={yo}
          actividad={editando}
          onCerrar={(id) => {
            setEditando(null);
            if (id) {
              recargar();
              setSel(id);
            }
          }}
        />
      )}
    </>
  );
}

/** HU-07.2: cuadrícula mensual. */
function Calendario({
  version,
  onAbrir,
  onNueva,
}: {
  version: number;
  onAbrir: (id: number) => void;
  onNueva?: (fecha: string) => void;
}) {
  const [mes, setMes] = useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1));
  });
  const [datos, setDatos] = useState<ActividadItem[] | null>(null);
  const [hoy, setHoy] = useState(iso(new Date()));
  const [tipo, setTipo] = useState("");

  // Semanas de lunes a domingo que cubren el mes.
  const dias = useMemo(() => {
    const inicio = new Date(mes);
    inicio.setUTCDate(1 - ((inicio.getUTCDay() + 6) % 7));
    const fin = new Date(
      Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + 1, 0),
    );
    fin.setUTCDate(fin.getUTCDate() + ((7 - fin.getUTCDay()) % 7));
    const out: string[] = [];
    for (const d = new Date(inicio); d <= fin; d.setUTCDate(d.getUTCDate() + 1))
      out.push(iso(d));
    return out;
  }, [mes]);

  useEffect(() => {
    setDatos(null);
    api(`/actividades?desde=${dias[0]}&hasta=${dias.at(-1)}&tipo=${tipo}`)
      .then((r) => r.json())
      .then((j) => {
        setDatos(j.datos ?? []);
        if (j.hoy) setHoy(j.hoy);
      });
  }, [dias, tipo, version]);

  const porDia = useMemo(() => {
    const m = new Map<string, ActividadItem[]>();
    for (const a of datos ?? [])
      m.set(a.fecha_programada, [...(m.get(a.fecha_programada) ?? []), a]);
    return m;
  }, [datos]);

  const mover = (n: number) =>
    setMes(new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + n, 1)));
  const mesActual = mes.toISOString().slice(0, 7);

  return (
    <Seccion
      titulo={`${MESES[mes.getUTCMonth()]} ${mes.getUTCFullYear()}`}
      descripcion="Haz clic en una actividad para ver su detalle"
      acciones={
        <div className="flex items-center gap-2">
          <Seleccion
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="w-44"
          >
            <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
            {TIPOS_ACTIVIDAD.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {TIPO_ACTIVIDAD_LABEL[t]}
              </NativeSelectOption>
            ))}
          </Seleccion>
          <Button
            variant="outline"
            size="icon"
            aria-label="Mes anterior"
            onClick={() => mover(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const d = new Date();
              setMes(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)));
            }}
          >
            Hoy
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Mes siguiente"
            onClick={() => mover(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2 text-xs">
        {TIPOS_ACTIVIDAD.map((t) => (
          <span
            key={t}
            className={cn("rounded border px-2 py-0.5", COLOR_TIPO[t])}
          >
            {TIPO_ACTIVIDAD_LABEL[t]}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 overflow-hidden rounded-lg border">
          {DIAS.map((d) => (
            <div
              key={d}
              className="border-b bg-muted/50 px-2 py-1.5 text-xs font-medium text-muted-foreground"
            >
              {d}
            </div>
          ))}
          {dias.map((d, i) => {
            const delMes = d.startsWith(mesActual);
            const lista = porDia.get(d) ?? [];
            return (
              <div
                key={d}
                className={cn(
                  "group flex min-h-28 flex-col gap-1 border-b p-1.5",
                  i % 7 !== 6 && "border-r",
                  !delMes && "bg-muted/30",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs",
                      d === hoy &&
                        "bg-primary font-semibold text-primary-foreground",
                      !delMes && "text-muted-foreground/60",
                    )}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {onNueva && d >= hoy && (
                    <button
                      type="button"
                      aria-label={`Programar el ${formatoFecha(d)}`}
                      onClick={() => onNueva(d)}
                      className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted focus:opacity-100"
                    >
                      <PlusIcon className="size-3.5" />
                    </button>
                  )}
                </div>
                {datos === null && delMes && i % 3 === 0 && (
                  <Skeleton className="h-5" />
                )}
                {lista.slice(0, 3).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onAbrir(a.id)}
                    title={`${TIPO_ACTIVIDAD_LABEL[a.tipo]}: ${a.titulo}`}
                    className={cn(
                      "truncate rounded border px-1.5 py-0.5 text-left text-xs",
                      COLOR_TIPO[a.tipo],
                      a.estado === "CANCELADA" && "line-through opacity-50",
                      a.estado === "PROGRAMADA" &&
                        a.fecha_programada < hoy &&
                        "ring-1 ring-red-400",
                    )}
                  >
                    {a.estado === "EJECUTADA" && "✓ "}
                    {a.titulo}
                  </button>
                ))}
                {lista.length > 3 && (
                  <span className="px-1 text-xs text-muted-foreground">
                    +{lista.length - 3} más
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Seccion>
  );
}

/** HU-07.2 y HU-07.6: lista con filtros y exportación. */
function Lista({
  version,
  onAbrir,
}: {
  version: number;
  onAbrir: (id: number) => void;
}) {
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState("");
  const [estado, setEstado] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<ActividadItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [hoy, setHoy] = useState(iso(new Date()));

  const query = () => new URLSearchParams({ q, tipo, estado }).toString();
  const cargar = useCallback(async () => {
    const j = await api(`/actividades?${query()}&pagina=${pagina}`).then((r) =>
      r.json(),
    );
    setDatos(j.datos ?? []);
    setTotal(j.total ?? 0);
    if (j.hoy) setHoy(j.hoy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tipo, estado, pagina, version]);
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
    <Seccion
      titulo="Actividades"
      descripcion={`${total} actividad${total === 1 ? "" : "es"}`}
      acciones={
        <BotonesExportar
          nombre="actividades"
          titulo="Actividades de supervisión"
          columnas={COLUMNAS}
          obtener={() =>
            api(`/actividades/exportar?${query()}`).then((r) => r.json())
          }
        />
      }
    >
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Buscar por título o institución"
            value={q}
            onChange={filtro(setQ)}
          />
        </div>
        <Seleccion value={tipo} onChange={filtro(setTipo)}>
          <NativeSelectOption value="">Todos los tipos</NativeSelectOption>
          {TIPOS_ACTIVIDAD.map((t) => (
            <NativeSelectOption key={t} value={t}>
              {TIPO_ACTIVIDAD_LABEL[t]}
            </NativeSelectOption>
          ))}
        </Seleccion>
        <Seleccion value={estado} onChange={filtro(setEstado)}>
          <NativeSelectOption value="">Todos los estados</NativeSelectOption>
          <NativeSelectOption value="PROGRAMADA">
            Programadas
          </NativeSelectOption>
          <NativeSelectOption value="PENDIENTE_REGISTRO">
            Pendientes de registro
          </NativeSelectOption>
          <NativeSelectOption value="EJECUTADA">Ejecutadas</NativeSelectOption>
          <NativeSelectOption value="CANCELADA">Canceladas</NativeSelectOption>
        </Seleccion>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Actividad</TableHead>
              <TableHead>Institución</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Compromisos</TableHead>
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
                titulo="No hay actividades con estos filtros"
              />
            )}
            {datos?.map((a) => {
              const e = estadoVisible(a, hoy);
              return (
                <TableRow
                  key={a.id}
                  className="cursor-pointer"
                  onClick={() => onAbrir(a.id)}
                >
                  <TableCell className="whitespace-nowrap">
                    {formatoFecha(a.fecha_programada)}
                  </TableCell>
                  <TableCell className="max-w-80">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate font-medium">{a.titulo}</span>
                      <span
                        className={cn(
                          "w-fit rounded border px-1.5 text-xs",
                          COLOR_TIPO[a.tipo],
                        )}
                      >
                        {TIPO_ACTIVIDAD_LABEL[a.tipo]}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-60">
                    <DosLineas
                      principal={
                        a.institucion ??
                        (a.ugel ? `Toda la ${a.ugel}` : "Regional")
                      }
                      secundario={a.responsable}
                    />
                  </TableCell>
                  <TableCell>
                    <Estado tono={e.tono}>{e.texto}</Estado>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">
                    {a.compromisos_total
                      ? `${a.compromisos_cumplidos}/${a.compromisos_total} cumplidos`
                      : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <Paginacion pagina={pagina} total={total} onCambiar={setPagina} />
    </Seccion>
  );
}

/** HU-07.1 y HU-07.5: programar o editar una actividad. */
function EditarActividad({
  yo,
  actividad,
  fechaInicial = "",
  onCerrar,
}: {
  yo: Usuario;
  actividad?: ActividadDetalle;
  fechaInicial?: string;
  onCerrar: (id?: number) => void;
}) {
  const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
  const [f, setF] = useState({
    tipo: actividad?.tipo ?? "VISITA",
    titulo: actividad?.titulo ?? "",
    objetivo: actividad?.objetivo ?? "",
    fecha_programada: actividad?.fecha_programada ?? fechaInicial,
    ugel_id: String(actividad?.ugel_id ?? (regional ? "" : (yo.ugel_id ?? ""))),
    institucion_id: String(actividad?.institucion_id ?? ""),
    responsable_id: String(actividad?.responsable_id ?? yo.id),
  });
  const [ugeles, setUgeles] = useState<Ugel[]>([]);
  const [ies, setIes] = useState<Institucion[]>([]);
  const [responsables, setResponsables] = useState<
    { id: number; nombres: string; rol: Rol }[]
  >([]);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (regional)
      fetch("/api/publico/ugel")
        .then((r) => r.json())
        .then(setUgeles);
  }, [regional]);
  useEffect(() => {
    if (!f.ugel_id) {
      setIes([]);
    } else
      api(`/catalogos/instituciones?ugel_id=${f.ugel_id}`)
        .then((r) => r.json())
        .then(setIes);
    if (yo.rol !== "ESPECIALISTA")
      api(`/actividades/responsables?ugel_id=${f.ugel_id}`)
        .then((r) => r.json())
        .then(setResponsables);
  }, [f.ugel_id, yo.rol]);

  const campo =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF((x) => ({
        ...x,
        [k]: e.target.value,
        ...(k === "ugel_id" ? { institucion_id: "" } : {}),
      }));

  const requiereIE = f.tipo === "VISITA" || f.tipo === "ASISTENCIA_TECNICA";

  const enviar = async () => {
    setOcupado(true);
    setError("");
    setCampos({});
    const body = {
      tipo: f.tipo,
      titulo: f.titulo,
      objetivo: f.objetivo,
      fecha_programada: f.fecha_programada,
      ugel_id: Number(f.ugel_id) || null,
      institucion_id: Number(f.institucion_id) || null,
      ...(yo.rol !== "ESPECIALISTA"
        ? { responsable_id: Number(f.responsable_id) }
        : {}),
    };
    const r = await api(
      actividad ? `/actividades/${actividad.id}` : "/actividades",
      {
        method: actividad ? "PATCH" : "POST",
        body: JSON.stringify(body),
      },
    );
    setOcupado(false);
    if (r.ok) {
      const j = actividad
        ? { id: actividad.id }
        : ((await r.json()) as { id: number });
      avisar.exito(
        actividad ? "Actividad actualizada" : "Actividad programada",
        `${TIPO_ACTIVIDAD_LABEL[f.tipo as TipoActividad]} del ${formatoFecha(f.fecha_programada)}`,
      );
      onCerrar(j.id);
      return;
    }
    const j = (await r
      .clone()
      .json()
      .catch(() => ({}))) as { campos?: Record<string, string> };
    if (j.campos) setCampos(j.campos);
    else setError(await errorDe(r));
  };

  return (
    <Modal
      ancho="sm:max-w-2xl"
      titulo={
        actividad ? "Editar o reprogramar actividad" : "Programar actividad"
      }
      descripcion={
        yo.rol === "ESPECIALISTA"
          ? "La actividad quedará a tu cargo."
          : "Asigna un responsable de la UGEL o de la DREA."
      }
      onCerrar={() => onCerrar()}
      pie={
        <>
          <Button variant="outline" onClick={() => onCerrar()}>
            Cancelar
          </Button>
          <Button disabled={ocupado} onClick={enviar}>
            {actividad ? "Guardar" : "Programar"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Tipo" error={campos.tipo}>
          <Seleccion value={f.tipo} onChange={campo("tipo")}>
            {TIPOS_ACTIVIDAD.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {TIPO_ACTIVIDAD_LABEL[t]}
              </NativeSelectOption>
            ))}
          </Seleccion>
        </Campo>
        <Campo label="Fecha programada" error={campos.fecha_programada}>
          <Input
            type="date"
            value={f.fecha_programada}
            onChange={campo("fecha_programada")}
          />
        </Campo>
        <div className="sm:col-span-2">
          <Campo label="Título" error={campos.titulo}>
            <Input
              value={f.titulo}
              maxLength={150}
              onChange={campo("titulo")}
              placeholder="Ej.: Monitoreo de la práctica pedagógica"
            />
          </Campo>
        </div>
        {regional && (
          <Campo label="UGEL">
            <Seleccion value={f.ugel_id} onChange={campo("ugel_id")}>
              <NativeSelectOption value="">
                Regional (sin UGEL)
              </NativeSelectOption>
              {ugeles.map((u) => (
                <NativeSelectOption key={u.id} value={u.id}>
                  {u.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        )}
        <div className={cn(!regional && "sm:col-span-2")}>
          <Campo
            label={
              requiereIE
                ? "Institución educativa"
                : "Institución educativa (opcional)"
            }
            error={campos.institucion_id}
          >
            <Seleccion
              value={f.institucion_id}
              onChange={campo("institucion_id")}
              disabled={!f.ugel_id}
            >
              <NativeSelectOption value="">
                {f.ugel_id ? "Ninguna (toda la UGEL)" : "Elige primero la UGEL"}
              </NativeSelectOption>
              {ies.map((i) => (
                <NativeSelectOption key={i.id} value={i.id}>
                  {i.codigo_modular} · {i.nombre}
                </NativeSelectOption>
              ))}
            </Seleccion>
          </Campo>
        </div>
        {yo.rol !== "ESPECIALISTA" && (
          <div className="sm:col-span-2">
            <Campo label="Responsable" error={campos.responsable_id}>
              <Seleccion
                value={f.responsable_id}
                onChange={campo("responsable_id")}
              >
                {!responsables.some(
                  (u) => String(u.id) === f.responsable_id,
                ) && (
                  <NativeSelectOption value={f.responsable_id}>
                    {f.responsable_id === String(yo.id)
                      ? `${yo.nombres} (yo)`
                      : "Selecciona…"}
                  </NativeSelectOption>
                )}
                {responsables.map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {u.nombres} ·{" "}
                    {u.rol === "ESPECIALISTA" ? "Especialista" : u.rol}
                  </NativeSelectOption>
                ))}
              </Seleccion>
            </Campo>
          </div>
        )}
        <div className="sm:col-span-2">
          <Campo label="Objetivo (opcional)" error={campos.objetivo}>
            <Textarea
              rows={3}
              maxLength={2000}
              value={f.objetivo}
              onChange={campo("objetivo")}
            />
          </Campo>
        </div>
      </div>
      {(() => {
        // Errores sin campo visible en el formulario.
        const texto =
          error ||
          campos.solicitud_id ||
          (yo.rol === "ESPECIALISTA" ? campos.responsable_id : "");
        return (
          texto && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{texto}</AlertDescription>
            </Alert>
          )
        );
      })()}
    </Modal>
  );
}
