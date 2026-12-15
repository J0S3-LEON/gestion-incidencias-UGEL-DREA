import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CalendarCheckIcon,
  ClockIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  HandshakeIcon,
  InboxIcon,
  StarIcon,
  TimerIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { avisar } from "../lib/avisos";
import { api } from "../lib/api";
import {
  exportarExcelHojas,
  exportarPDFHojas,
  type Hoja,
} from "../lib/exportar";
import { formatoFecha } from "../lib/plazos";
import {
  ESTADO_LABEL,
  TIPO_ACTIVIDAD_LABEL,
  TIPO_LABEL,
  type EstadoSolicitud,
  type TipoActividad,
  type TipoServicio,
  type Ugel,
  type Usuario,
} from "../lib/tipos";
import { Seccion, Seleccion, errorDe } from "./comun";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";

interface Reporte {
  filtros: { desde: string; hasta: string };
  generado_en: string;
  solicitudes: {
    total: number;
    atendidas: number;
    anuladas: number;
    en_plazo: number;
    vencidas: number;
    dias_promedio: number | null;
    satisfaccion: number | null;
    calificaciones: number;
    pct_en_plazo: number | null;
    pct_atendidas: number | null;
    por_estado: { clave: EstadoSolicitud; n: number }[];
    por_tipo: { clave: TipoServicio; n: number }[];
    por_ugel: {
      ugel: string;
      total: number;
      atendidas: number;
      en_plazo: number;
      vencidas: number;
      pct_en_plazo: number | null;
    }[];
    por_servicio: { servicio: string; n: number }[];
    tendencia: { mes: string; registradas: number; atendidas: number }[];
  };
  actividades: {
    total: number;
    ejecutadas: number;
    canceladas: number;
    programadas: number;
    pendientes_registro: number;
    participantes: number;
    pct_ejecucion: number | null;
    compromisos: number;
    compromisos_cumplidos: number;
    pct_compromisos: number | null;
    por_tipo: { clave: TipoActividad; total: number; ejecutadas: number }[];
    por_ugel: {
      ugel: string;
      total: number;
      ejecutadas: number;
      canceladas: number;
    }[];
  };
}

/** Colores de series: slots 1 y 2 de la paleta categórica validada (guía de dataviz). */
const SERIE = { s1: "#257de0", s2: "#f47230" };
const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
const etiquetaMes = (m: string) =>
  `${MESES[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`;
const pctTxt = (x: number | null) =>
  x === null ? "—" : `${x.toLocaleString("es-PE")} %`;

const hoy = () =>
  new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
const haceDias = (n: number) =>
  new Date(Date.now() - 5 * 3_600_000 - n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Spec 09: tablero de indicadores. */
export function Reportes({ yo }: { yo: Usuario }) {
  const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
  const [desde, setDesde] = useState(() => `${haceDias(365).slice(0, 7)}-01`);
  const [hasta, setHasta] = useState(hoy);
  const [ugel, setUgel] = useState("");
  const [ugeles, setUgeles] = useState<Ugel[]>([]);
  const [datos, setDatos] = useState<Reporte | null>(null);
  const [error, setError] = useState("");
  const [cache, setCache] = useState("");

  useEffect(() => {
    if (regional)
      fetch("/api/publico/ugel")
        .then((r) => r.json())
        .then(setUgeles);
  }, [regional]);

  const query = useMemo(
    () => new URLSearchParams({ desde, hasta, ugel_id: ugel }).toString(),
    [desde, hasta, ugel],
  );
  useEffect(() => {
    let vivo = true;
    setDatos(null);
    setError("");
    api(`/reportes?${query}`).then(async (r) => {
      if (!vivo) return;
      if (!r.ok)
        return setError(await errorDe(r, "No se pudo generar el reporte"));
      setCache(r.headers.get("x-cache") ?? "");
      setDatos(await r.json());
    });
    return () => {
      vivo = false;
    };
  }, [query]);

  const alcance = regional
    ? ugel
      ? (ugeles.find((u) => String(u.id) === ugel)?.nombre ?? "UGEL")
      : "Toda la región"
    : yo.rol === "DIRECTOR"
      ? (yo.institucion ?? "Mi institución")
      : (yo.ugel ?? "Mi UGEL");

  const atajo = (dias: number) => {
    setDesde(haceDias(dias));
    setHasta(hoy());
  };

  return (
    <>
      <Card className="py-3">
        <CardContent className="flex flex-wrap items-end gap-3 px-4">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Desde
            <Input
              type="date"
              value={desde}
              max={hasta}
              onChange={(e) => e.target.value && setDesde(e.target.value)}
              className="w-40"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Hasta
            <Input
              type="date"
              value={hasta}
              min={desde}
              onChange={(e) => e.target.value && setHasta(e.target.value)}
              className="w-40"
            />
          </label>
          {regional && (
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              UGEL
              <Seleccion
                value={ugel}
                onChange={(e) => setUgel(e.target.value)}
                className="w-56"
              >
                <NativeSelectOption value="">Toda la región</NativeSelectOption>
                {ugeles.map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {u.nombre}
                  </NativeSelectOption>
                ))}
              </Seleccion>
            </label>
          )}
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => atajo(30)}>
              30 días
            </Button>
            <Button variant="outline" size="sm" onClick={() => atajo(182)}>
              6 meses
            </Button>
            <Button variant="outline" size="sm" onClick={() => atajo(365)}>
              12 meses
            </Button>
          </div>
          <div className="ml-auto flex gap-2">
            <BotonExportar
              tipo="xlsx"
              datos={datos}
              query={query}
              alcance={alcance}
            />
            <BotonExportar
              tipo="pdf"
              datos={datos}
              query={query}
              alcance={alcance}
            />
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {!datos && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}
      {datos && <Tablero d={datos} alcance={alcance} cache={cache} />}
    </>
  );
}

function Tablero({
  d,
  alcance,
  cache,
}: {
  d: Reporte;
  alcance: string;
  cache: string;
}) {
  const s = d.solicitudes;
  const a = d.actividades;
  const minutos = Math.max(
    0,
    Math.round((Date.now() - Date.parse(d.generado_en)) / 60_000),
  );
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {alcance} · del {formatoFecha(d.filtros.desde)} al{" "}
        {formatoFecha(d.filtros.hasta)} ·{" "}
        {cache === "HIT" && minutos > 0
          ? `datos de hace ${minutos} min`
          : "datos actualizados"}
      </p>

      <h3 className="text-sm font-medium text-muted-foreground">
        Solicitudes e incidencias
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra
          icono={InboxIcon}
          titulo="Registradas"
          valor={s.total.toLocaleString("es-PE")}
          nota={`${s.atendidas} atendidas · ${s.anuladas} anuladas`}
        />
        <Cifra
          icono={ClockIcon}
          titulo="Atendidas en plazo"
          valor={pctTxt(s.pct_en_plazo)}
          nota={`${s.en_plazo} de ${s.atendidas} atendidas`}
          barra={s.pct_en_plazo}
        />
        <Cifra
          icono={TimerIcon}
          titulo="Tiempo promedio de atención"
          valor={
            s.dias_promedio === null
              ? "—"
              : `${s.dias_promedio.toLocaleString("es-PE")} días`
          }
          nota="Desde el registro hasta la respuesta"
        />
        <Cifra
          icono={StarIcon}
          titulo="Satisfacción"
          valor={
            s.satisfaccion === null
              ? "—"
              : `${s.satisfaccion.toLocaleString("es-PE")} / 5`
          }
          nota={`${s.calificaciones} calificaciones`}
        />
      </div>
      {s.vencidas > 0 && (
        <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <TriangleAlertIcon className="size-4" /> {s.vencidas} solicitud
          {s.vencidas === 1 ? "" : "es"} del período vencida
          {s.vencidas === 1 ? "" : "s"} sin atender.
        </p>
      )}

      <Seccion
        titulo="Tendencia mensual"
        descripcion="Solicitudes registradas y atendidas por mes"
      >
        <Tendencia datos={s.tendencia} />
      </Seccion>

      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion titulo="Por tipo">
          <Barras
            filas={s.por_tipo.map((x) => ({
              etiqueta: TIPO_LABEL[x.clave] ?? x.clave,
              valor: x.n,
            }))}
          />
        </Seccion>
        <Seccion titulo="Por estado">
          <Barras
            filas={s.por_estado.map((x) => ({
              etiqueta: ESTADO_LABEL[x.clave] ?? x.clave,
              valor: x.n,
            }))}
          />
        </Seccion>
        <Seccion titulo="Servicios más solicitados">
          <Barras
            filas={s.por_servicio.map((x) => ({
              etiqueta: x.servicio,
              valor: x.n,
            }))}
          />
        </Seccion>
        <Seccion
          titulo="Por UGEL"
          descripcion="Total registradas · % atendidas en plazo"
        >
          <Barras
            filas={s.por_ugel.map((x) => ({
              etiqueta: x.ugel,
              valor: x.total,
              extra: `${pctTxt(x.pct_en_plazo)} en plazo${x.vencidas ? ` · ${x.vencidas} vencidas` : ""}`,
            }))}
          />
        </Seccion>
      </div>

      <h3 className="text-sm font-medium text-muted-foreground">
        Actividades de supervisión
      </h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra
          icono={CalendarCheckIcon}
          titulo="Ejecución"
          valor={pctTxt(a.pct_ejecucion)}
          nota={`${a.ejecutadas} ejecutadas de ${a.total - a.canceladas} no canceladas`}
          barra={a.pct_ejecucion}
        />
        <Cifra
          icono={TriangleAlertIcon}
          titulo="Pendientes de registro"
          valor={String(a.pendientes_registro)}
          nota={`${a.programadas} programadas a futuro · ${a.canceladas} canceladas`}
        />
        <Cifra
          icono={InboxIcon}
          titulo="Participantes"
          valor={a.participantes.toLocaleString("es-PE")}
          nota="En actividades ejecutadas"
        />
        <Cifra
          icono={HandshakeIcon}
          titulo="Compromisos cumplidos"
          valor={pctTxt(a.pct_compromisos)}
          nota={`${a.compromisos_cumplidos} de ${a.compromisos}`}
          barra={a.pct_compromisos}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seccion
          titulo="Actividades por tipo"
          descripcion="Total programadas · ejecutadas"
        >
          <Barras
            filas={a.por_tipo.map((x) => ({
              etiqueta: TIPO_ACTIVIDAD_LABEL[x.clave] ?? x.clave,
              valor: x.total,
              extra: `${x.ejecutadas} ejecutadas`,
            }))}
          />
        </Seccion>
        <Seccion
          titulo="Actividades por UGEL"
          descripcion="Total programadas · ejecutadas"
        >
          <Barras
            filas={a.por_ugel.map((x) => ({
              etiqueta: x.ugel,
              valor: x.total,
              extra: `${x.ejecutadas} ejecutadas`,
            }))}
          />
        </Seccion>
      </div>
    </>
  );
}

/** Tarjeta de cifra clave. La barra opcional muestra un porcentaje (una sola magnitud, un solo tono). */
function Cifra({
  icono: Icono,
  titulo,
  valor,
  nota,
  barra,
}: {
  icono: LucideIcon;
  titulo: string;
  valor: string;
  nota: string;
  barra?: number | null;
}) {
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-2 px-4">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Icono className="size-4" /> {titulo}
        </p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">
          {valor}
        </p>
        {barra !== undefined && (
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            aria-hidden
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${barra ?? 0}%`, background: SERIE.s1 }}
            />
          </div>
        )}
        <p className="text-xs text-muted-foreground">{nota}</p>
      </CardContent>
    </Card>
  );
}

/** Barras horizontales de una sola serie, con el valor rotulado al final de cada barra. */
function Barras({
  filas,
}: {
  filas: { etiqueta: string; valor: number; extra?: string }[];
}) {
  if (!filas.length)
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Sin datos en el período.
      </p>
    );
  const max = Math.max(...filas.map((f) => f.valor), 1);
  return (
    <ul className="flex flex-col gap-2.5">
      {filas.map((f) => (
        <li
          key={f.etiqueta}
          className="group grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr]"
        >
          <span className="truncate text-muted-foreground" title={f.etiqueta}>
            {f.etiqueta}
          </span>
          <div
            className="flex min-w-0 items-center gap-2"
            title={`${f.etiqueta}: ${f.valor}${f.extra ? ` · ${f.extra}` : ""}`}
          >
            <div
              className="h-4 rounded-r-[4px] transition-opacity group-hover:opacity-80"
              style={{
                width: `${Math.max((f.valor / max) * 100, 1.5)}%`,
                background: SERIE.s1,
              }}
            />
            <span className="shrink-0 font-medium tabular-nums">
              {f.valor.toLocaleString("es-PE")}
            </span>
            {f.extra && (
              <span className="truncate text-xs text-muted-foreground">
                {f.extra}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Barras agrupadas por mes: registradas (slot 1) y atendidas (slot 2), con leyenda y tooltip. */
function Tendencia({ datos }: { datos: Reporte["solicitudes"]["tendencia"] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const max = Math.max(
    ...datos.flatMap((d) => [d.registradas, d.atendidas]),
    1,
  );
  const alto = 180;
  const marcas = [0, Math.ceil(max / 2), max];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-4 text-xs text-muted-foreground">
        <Leyenda color={SERIE.s1}>Registradas</Leyenda>
        <Leyenda color={SERIE.s2}>Atendidas</Leyenda>
      </div>
      <div className="flex gap-2">
        <div
          className="flex flex-col justify-between pb-6 text-right text-[11px] text-muted-foreground tabular-nums"
          style={{ height: alto + 24 }}
        >
          {[...marcas].reverse().map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
        <div className="relative flex-1 overflow-x-auto">
          <div
            className="flex min-w-max items-end gap-1 border-b"
            style={{ height: alto }}
          >
            {datos.map((d, i) => (
              <div
                key={d.mes}
                className={cn(
                  "relative flex h-full min-w-10 flex-1 items-end justify-center gap-[2px] rounded-t px-1",
                  activo === i && "bg-muted/60",
                )}
                onMouseEnter={() => setActivo(i)}
                onMouseLeave={() => setActivo(null)}
                onFocus={() => setActivo(i)}
                onBlur={() => setActivo(null)}
                tabIndex={0}
                aria-label={`${etiquetaMes(d.mes)}: ${d.registradas} registradas, ${d.atendidas} atendidas`}
              >
                {[
                  [d.registradas, SERIE.s1],
                  [d.atendidas, SERIE.s2],
                ].map(([v, c], j) => (
                  <div
                    key={j}
                    className="w-3 rounded-t-[4px]"
                    style={{
                      height: `${((v as number) / max) * 100}%`,
                      minHeight: (v as number) > 0 ? 2 : 0,
                      background: c as string,
                    }}
                  />
                ))}
                {activo === i && (
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md">
                    <p className="font-medium">{etiquetaMes(d.mes)}</p>
                    <Leyenda color={SERIE.s1}>
                      {d.registradas} registradas
                    </Leyenda>
                    <Leyenda color={SERIE.s2}>{d.atendidas} atendidas</Leyenda>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="flex min-w-max gap-1 pt-1">
            {datos.map((d) => (
              <span
                key={d.mes}
                className="min-w-10 flex-1 text-center text-[11px] text-muted-foreground"
              >
                {etiquetaMes(d.mes)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Leyenda({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-sm" style={{ background: color }} />
      {children}
    </span>
  );
}

/** HU-09.5: exporta todas las secciones más el detalle por institución. */
function BotonExportar({
  tipo,
  datos,
  query,
  alcance,
}: {
  tipo: "xlsx" | "pdf";
  datos: Reporte | null;
  query: string;
  alcance: string;
}) {
  const [ocupado, setOcupado] = useState(false);
  const exportar = async () => {
    if (!datos) return;
    setOcupado(true);
    const trabajo = (async () => {
      const r = await api(`/reportes/instituciones?${query}`);
      if (!r.ok) throw new Error(await errorDe(r));
      const ies = (await r.json()) as Record<string, string | number | null>[];
      const hojas = hojasDe(datos, ies);
      const sub = `${alcance} · ${formatoFecha(datos.filtros.desde)} al ${formatoFecha(datos.filtros.hasta)}`;
      if (tipo === "xlsx") await exportarExcelHojas("reporte-drea", hojas);
      else
        await exportarPDFHojas(
          "reporte-drea",
          "Reporte de gestión",
          sub,
          hojas,
        );
    })();
    try {
      await avisar.promesa(trabajo, {
        cargando: `Generando ${tipo === "xlsx" ? "Excel" : "PDF"}…`,
        exito: () => ({ title: "Reporte listo", description: alcance }),
        error: (e) => ({
          title: "No se pudo exportar",
          description: String((e as Error).message ?? e),
        }),
      });
    } catch {
      /* el aviso ya informó el error */
    } finally {
      setOcupado(false);
    }
  };
  const Icono = tipo === "xlsx" ? FileSpreadsheetIcon : FileTextIcon;
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!datos || ocupado}
      onClick={exportar}
    >
      <Icono /> {tipo === "xlsx" ? "Excel" : "PDF"}
    </Button>
  );
}

function hojasDe(
  d: Reporte,
  ies: Record<string, string | number | null>[],
): Hoja[] {
  const s = d.solicitudes;
  const a = d.actividades;
  return [
    {
      titulo: "Resumen",
      columnas: ["Indicador", "Valor"],
      filas: [
        ["Solicitudes registradas", s.total],
        ["Solicitudes atendidas", s.atendidas],
        ["Solicitudes anuladas", s.anuladas],
        ["% atendidas en plazo", s.pct_en_plazo],
        ["Tiempo promedio de atención (días)", s.dias_promedio],
        ["Satisfacción promedio (1-5)", s.satisfaccion],
        ["Calificaciones", s.calificaciones],
        ["Vencidas sin atender", s.vencidas],
        ["Actividades programadas (total)", a.total],
        ["Actividades ejecutadas", a.ejecutadas],
        ["Actividades canceladas", a.canceladas],
        ["Pendientes de registro", a.pendientes_registro],
        ["% de ejecución", a.pct_ejecucion],
        ["Participantes", a.participantes],
        ["Compromisos", a.compromisos],
        ["% compromisos cumplidos", a.pct_compromisos],
      ],
    },
    {
      titulo: "Por UGEL",
      columnas: [
        "UGEL",
        "Registradas",
        "Atendidas",
        "En plazo",
        "% en plazo",
        "Vencidas",
      ],
      filas: s.por_ugel.map((u) => [
        u.ugel,
        u.total,
        u.atendidas,
        u.en_plazo,
        u.pct_en_plazo,
        u.vencidas,
      ]),
    },
    {
      titulo: "Por tipo y estado",
      columnas: ["Dimensión", "Valor", "Solicitudes"],
      filas: [
        ...s.por_tipo.map(
          (x) =>
            ["Tipo", TIPO_LABEL[x.clave] ?? x.clave, x.n] as (
              string | number
            )[],
        ),
        ...s.por_estado.map(
          (x) =>
            ["Estado", ESTADO_LABEL[x.clave] ?? x.clave, x.n] as (
              string | number
            )[],
        ),
      ],
    },
    {
      titulo: "Servicios",
      columnas: ["Servicio", "Solicitudes"],
      filas: s.por_servicio.map((x) => [x.servicio, x.n]),
    },
    {
      titulo: "Tendencia mensual",
      columnas: ["Mes", "Registradas", "Atendidas"],
      filas: s.tendencia.map((t) => [t.mes, t.registradas, t.atendidas]),
    },
    {
      titulo: "Actividades",
      columnas: ["UGEL", "Programadas", "Ejecutadas", "Canceladas"],
      filas: a.por_ugel.map((u) => [
        u.ugel,
        u.total,
        u.ejecutadas,
        u.canceladas,
      ]),
    },
    {
      titulo: "Por institución",
      columnas: [
        "Código modular",
        "Institución",
        "UGEL",
        "Nivel",
        "Solicitudes",
        "Atendidas",
        "En plazo",
        "Vencidas",
        "Satisfacción",
        "Actividades ejecutadas",
      ],
      filas: ies.map((i) => [
        i.codigo_modular,
        i.institucion,
        i.ugel,
        i.nivel,
        i.solicitudes,
        i.atendidas,
        i.en_plazo,
        i.vencidas,
        i.satisfaccion,
        i.actividades_ejecutadas,
      ]),
    },
  ];
}
