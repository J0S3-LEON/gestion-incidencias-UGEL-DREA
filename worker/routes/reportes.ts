import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { LIMITE_EXPORTACION } from "../lib/http";
import { hoyLima, sumarDias } from "../lib/fechas";

/** Reportes e indicadores (spec 09). */

export const TTL_REPORTE = 300;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DIAS = 3 * 366;
const SIN_ATENDER = "s.estado NOT IN ('ATENDIDA','CERRADA','ANULADA')";

interface Alcance {
  /** Condición sobre `s` (solicitud) y sobre `a` (actividad), con sus parámetros. */
  sol: string;
  act: string;
  params: unknown[];
  clave: string;
}

/** Alcance según el rol (sección 2) y los filtros de fecha (HU-09.3). */
function leerFiltros(c: Context<AppEnv>) {
  const yo = c.get("usuario")!;
  const hoy = hoyLima();
  const hasta = c.req.query("hasta") || hoy;
  const desde =
    c.req.query("desde") || `${sumarDias(hoy, -365).slice(0, 7)}-01`;
  const valida = (f: string) => FECHA.test(f) && !Number.isNaN(Date.parse(f));
  if (!valida(desde) || !valida(hasta) || desde > hasta)
    throw new HTTPException(400, { message: "Rango de fechas no válido" });
  if ((Date.parse(hasta) - Date.parse(desde)) / 86_400_000 > MAX_DIAS)
    throw new HTTPException(400, { message: "El rango máximo es de 3 años" });
  return {
    yo,
    desde,
    hasta,
    hastaExcl: sumarDias(hasta, 1),
    alcance: alcanceDe(yo, c.req.query("ugel_id")),
  };
}

/** Roles con acceso a reportes; el asistente (spec 10, HU-10.8) usa la misma regla. */
export const ROLES_REPORTES = [
  "ADMIN",
  "DREA",
  "UGEL",
  "ESPECIALISTA",
  "DIRECTOR",
] as const;
export const puedeVerReportes = (yo: Usuario) =>
  (ROLES_REPORTES as readonly string[]).includes(yo.rol);

export type Indicadores = Awaited<ReturnType<typeof calcular>>;

/** Indicadores de los últimos 12 meses con el alcance del rol, usando la misma caché que el tablero. */
export async function indicadoresPara(
  env: AppEnv["Bindings"],
  yo: Usuario,
): Promise<Indicadores> {
  const hasta = hoyLima();
  const desde = `${sumarDias(hasta, -365).slice(0, 7)}-01`;
  const f = {
    yo,
    desde,
    hasta,
    hastaExcl: sumarDias(hasta, 1),
    alcance: alcanceDe(yo),
  };
  const clave = `reporte:v1:${f.alcance.clave}:${desde}:${hasta}`;
  const enCache = await env.CACHE.get<Indicadores>(clave, "json");
  if (enCache) return enCache;
  const datos = await calcular(env.DB, f);
  await env.CACHE.put(clave, JSON.stringify(datos), {
    expirationTtl: TTL_REPORTE,
  });
  return datos;
}

function alcanceDe(yo: Usuario, ugelQuery?: string): Alcance {
  if (yo.rol === "ADMIN" || yo.rol === "DREA") {
    const ugel = Number(ugelQuery) || null;
    return ugel
      ? {
          sol: "s.ugel_id = ?",
          act: "a.ugel_id = ?",
          params: [ugel],
          clave: `ugel${ugel}`,
        }
      : { sol: "1 = 1", act: "1 = 1", params: [], clave: "region" };
  }
  if (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA")
    return {
      sol: "s.ugel_id = ?",
      act: "a.ugel_id = ?",
      params: [yo.ugel_id ?? -1],
      clave: `ugel${yo.ugel_id}`,
    };
  return {
    sol: "s.institucion_id = ?",
    act: "a.institucion_id = ?",
    params: [yo.institucion_id ?? -1],
    clave: `ie${yo.institucion_id}`,
  };
}

async function calcular(db: D1Database, f: ReturnType<typeof leerFiltros>) {
  const { alcance: al, desde, hastaExcl, hasta } = f;
  const hoy = hoyLima();
  const S = `FROM solicitud s WHERE ${al.sol} AND s.creado_en >= ? AND s.creado_en < ?`;
  const sp = [...al.params, desde, hastaExcl];
  const A = `FROM actividad a WHERE ${al.act} AND a.fecha_programada BETWEEN ? AND ?`;
  const ap = [...al.params, desde, hasta];
  const q = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p);

  const r = await db.batch([
    q(
      `SELECT COUNT(*) AS total,
         COALESCE(SUM(s.atendido_en IS NOT NULL), 0) AS atendidas,
         COALESCE(SUM(s.estado = 'ANULADA'), 0) AS anuladas,
         COALESCE(SUM(s.atendido_en IS NOT NULL AND date(s.atendido_en, '-5 hours') <= s.fecha_limite), 0) AS en_plazo,
         AVG(CASE WHEN s.atendido_en IS NOT NULL THEN julianday(s.atendido_en) - julianday(s.creado_en) END) AS dias_promedio,
         AVG(s.satisfaccion) AS satisfaccion,
         COUNT(s.satisfaccion) AS calificaciones,
         COALESCE(SUM(s.fecha_limite < ? AND ${SIN_ATENDER}), 0) AS vencidas
       ${S}`,
      hoy,
      ...sp,
    ),
    q(
      `SELECT s.estado AS clave, COUNT(*) AS n ${S} GROUP BY s.estado ORDER BY n DESC, clave`,
      ...sp,
    ),
    q(
      `SELECT s.tipo AS clave, COUNT(*) AS n ${S} GROUP BY s.tipo ORDER BY n DESC, clave`,
      ...sp,
    ),
    q(
      `SELECT g.nombre AS ugel, COUNT(*) AS total,
         SUM(s.atendido_en IS NOT NULL) AS atendidas,
         SUM(s.atendido_en IS NOT NULL AND date(s.atendido_en, '-5 hours') <= s.fecha_limite) AS en_plazo,
         SUM(s.fecha_limite < ? AND ${SIN_ATENDER}) AS vencidas
       FROM solicitud s JOIN ugel g ON g.id = s.ugel_id
       WHERE ${al.sol} AND s.creado_en >= ? AND s.creado_en < ?
       GROUP BY s.ugel_id ORDER BY total DESC, 1`,
      hoy,
      ...sp,
    ),
    q(
      `SELECT coalesce(sv.nombre, 'Sin servicio') AS servicio, COUNT(*) AS n
       FROM solicitud s LEFT JOIN servicio sv ON sv.id = s.servicio_id
       WHERE ${al.sol} AND s.creado_en >= ? AND s.creado_en < ?
       GROUP BY s.servicio_id ORDER BY n DESC, servicio LIMIT 10`,
      ...sp,
    ),
    q(
      `SELECT substr(s.creado_en, 1, 7) AS mes, COUNT(*) AS n ${S} GROUP BY mes`,
      ...sp,
    ),
    q(
      `SELECT substr(s.atendido_en, 1, 7) AS mes, COUNT(*) AS n FROM solicitud s
       WHERE ${al.sol} AND s.atendido_en >= ? AND s.atendido_en < ? GROUP BY mes`,
      ...sp,
    ),
    q(
      `SELECT COUNT(*) AS total,
         COALESCE(SUM(a.estado = 'EJECUTADA'), 0) AS ejecutadas,
         COALESCE(SUM(a.estado = 'CANCELADA'), 0) AS canceladas,
         COALESCE(SUM(a.estado = 'PROGRAMADA' AND a.fecha_programada >= ?), 0) AS programadas,
         COALESCE(SUM(a.estado = 'PROGRAMADA' AND a.fecha_programada < ?), 0) AS pendientes_registro,
         COALESCE(SUM(a.participantes), 0) AS participantes
       ${A}`,
      hoy,
      hoy,
      ...ap,
    ),
    q(
      `SELECT COUNT(c.id) AS total, COALESCE(SUM(c.cumplido), 0) AS cumplidos
       FROM compromiso c JOIN actividad a ON a.id = c.actividad_id
       WHERE ${al.act} AND a.fecha_programada BETWEEN ? AND ?`,
      ...ap,
    ),
    q(
      `SELECT a.tipo AS clave, COUNT(*) AS total, SUM(a.estado = 'EJECUTADA') AS ejecutadas
       ${A} GROUP BY a.tipo ORDER BY total DESC, 1`,
      ...ap,
    ),
    q(
      `SELECT coalesce(g.nombre, 'Regional') AS ugel, COUNT(*) AS total,
         SUM(a.estado = 'EJECUTADA') AS ejecutadas, SUM(a.estado = 'CANCELADA') AS canceladas
       FROM actividad a LEFT JOIN ugel g ON g.id = a.ugel_id
       WHERE ${al.act} AND a.fecha_programada BETWEEN ? AND ?
       GROUP BY a.ugel_id ORDER BY total DESC, 1`,
      ...ap,
    ),
  ]);
  const filas = <T>(i: number) => r[i].results as T[];
  const uno = <T>(i: number) => r[i].results[0] as T;

  type Res = {
    total: number;
    atendidas: number;
    anuladas: number;
    en_plazo: number;
    dias_promedio: number | null;
    satisfaccion: number | null;
    calificaciones: number;
    vencidas: number;
  };
  const sol = uno<Res>(0);
  const pct = (a: number, b: number) =>
    b ? Math.round((a / b) * 1000) / 10 : null;
  const redondeo = (x: number | null, d = 1) =>
    x === null ? null : Math.round(x * 10 ** d) / 10 ** d;

  // Meses completos del rango, aunque no tengan datos.
  const meses: string[] = [];
  for (let m = desde.slice(0, 7); m <= hasta.slice(0, 7);) {
    meses.push(m);
    const [y, mm] = m.split("-").map(Number);
    m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
  }
  const mapa = (i: number) =>
    new Map(filas<{ mes: string; n: number }>(i).map((x) => [x.mes, x.n]));
  const reg = mapa(5);
  const ate = mapa(6);

  const act = uno<{
    total: number;
    ejecutadas: number;
    canceladas: number;
    programadas: number;
    pendientes_registro: number;
    participantes: number;
  }>(7);
  const comp = uno<{ total: number; cumplidos: number }>(8);

  return {
    filtros: { desde, hasta, alcance: f.alcance.clave },
    solicitudes: {
      ...sol,
      dias_promedio: redondeo(sol.dias_promedio),
      satisfaccion: redondeo(sol.satisfaccion, 2),
      pct_en_plazo: pct(sol.en_plazo, sol.atendidas),
      pct_atendidas: pct(sol.atendidas, sol.total - sol.anuladas),
      por_estado: filas(1),
      por_tipo: filas(2),
      por_ugel: filas<{
        ugel: string;
        total: number;
        atendidas: number;
        en_plazo: number;
        vencidas: number;
      }>(3).map((u) => ({ ...u, pct_en_plazo: pct(u.en_plazo, u.atendidas) })),
      por_servicio: filas(4),
      tendencia: meses.map((m) => ({
        mes: m,
        registradas: reg.get(m) ?? 0,
        atendidas: ate.get(m) ?? 0,
      })),
    },
    actividades: {
      ...act,
      pct_ejecucion: pct(act.ejecutadas, act.total - act.canceladas),
      compromisos: comp.total,
      compromisos_cumplidos: comp.cumplidos,
      pct_compromisos: pct(comp.cumplidos, comp.total),
      por_tipo: filas(9),
      por_ugel: filas(10),
    },
    generado_en: new Date().toISOString(),
  };
}

export const reportes = new Hono<AppEnv>()
  .use("*", requireRol(...ROLES_REPORTES))

  // HU-09.1 a HU-09.4
  .get("/", async (c) => {
    const f = leerFiltros(c);
    const clave = `reporte:v1:${f.alcance.clave}:${f.desde}:${f.hasta}`;
    const enCache = await c.env.CACHE.get(clave, "json");
    if (enCache) {
      c.header("X-Cache", "HIT");
      return c.json(enCache);
    }
    const datos = await calcular(c.env.DB, f);
    c.executionCtx.waitUntil(
      c.env.CACHE.put(clave, JSON.stringify(datos), {
        expirationTtl: TTL_REPORTE,
      }),
    );
    c.header("X-Cache", "MISS");
    return c.json(datos);
  })

  // HU-09.5: detalle por institución
  .get("/instituciones", async (c) => {
    const f = leerFiltros(c);
    const al = f.alcance;
    const { results } = await c.env.DB.prepare(
      `SELECT i.codigo_modular, i.nombre AS institucion, g.nombre AS ugel, i.nivel,
         COUNT(*) AS solicitudes,
         SUM(s.atendido_en IS NOT NULL) AS atendidas,
         SUM(s.atendido_en IS NOT NULL AND date(s.atendido_en, '-5 hours') <= s.fecha_limite) AS en_plazo,
         SUM(s.fecha_limite < ? AND ${SIN_ATENDER}) AS vencidas,
         ROUND(AVG(s.satisfaccion), 2) AS satisfaccion,
         (SELECT COUNT(*) FROM actividad a WHERE a.institucion_id = i.id AND a.estado = 'EJECUTADA'
            AND a.fecha_programada BETWEEN ? AND ?) AS actividades_ejecutadas
       FROM solicitud s JOIN institucion i ON i.id = s.institucion_id JOIN ugel g ON g.id = i.ugel_id
       WHERE ${al.sol} AND s.creado_en >= ? AND s.creado_en < ?
       GROUP BY i.id ORDER BY solicitudes DESC, i.nombre LIMIT ?`,
    )
      .bind(
        hoyLima(),
        f.desde,
        f.hasta,
        ...al.params,
        f.desde,
        f.hastaExcl,
        LIMITE_EXPORTACION,
      )
      .all();
    return c.json(results);
  });
