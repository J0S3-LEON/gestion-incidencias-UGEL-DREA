import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Rol, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import { LIMITE_EXPORTACION, leerMotivo } from "../lib/http";
import { hoyLima } from "../lib/fechas";
import { avisar } from "../lib/notificaciones";

/** Actividades de supervisión (spec 07). */

export const TIPOS_ACTIVIDAD = [
  "VISITA",
  "CAPACITACION",
  "REUNION",
  "ASISTENCIA_TECNICA",
] as const;
const ESTADOS_ACTIVIDAD = ["PROGRAMADA", "EJECUTADA", "CANCELADA"];
const CON_INSTITUCION = ["VISITA", "ASISTENCIA_TECNICA"];
const TIPO_TEXTO: Record<string, string> = {
  VISITA: "visita",
  CAPACITACION: "capacitación",
  REUNION: "reunión",
  ASISTENCIA_TECNICA: "asistencia técnica",
};
const POR_PAGINA = 20;
const MAX_COMPROMISOS = 20;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const fechaValida = (f: string) =>
  FECHA.test(f) && !Number.isNaN(new Date(`${f}T00:00:00Z`).getTime());
const ddmm = (f: string) =>
  `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

interface Actividad {
  id: number;
  tipo: string;
  titulo: string;
  estado: string;
  ugel_id: number | null;
  institucion_id: number | null;
  responsable_id: number;
  fecha_programada: string;
}

const regional = (rol: Rol) => rol === "ADMIN" || rol === "DREA";

export const puedeGestionarActividad = (yo: Usuario, a: Actividad) =>
  regional(yo.rol) ||
  a.responsable_id === yo.id ||
  (yo.rol === "UGEL" && a.ugel_id !== null && a.ugel_id === yo.ugel_id);

export function puedeVerActividad(yo: Usuario, a: Actividad) {
  if (regional(yo.rol) || a.responsable_id === yo.id) return true;
  if (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA")
    return a.ugel_id === yo.ugel_id;
  return a.institucion_id !== null && a.institucion_id === yo.institucion_id;
}

export function filtroVisibilidad(yo: Usuario): {
  sql: string;
  params: unknown[];
} {
  if (regional(yo.rol)) return { sql: "1 = 1", params: [] };
  if (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA")
    return {
      sql: "(a.ugel_id = ? OR a.responsable_id = ?)",
      params: [yo.ugel_id, yo.id],
    };
  return { sql: "a.institucion_id = ?", params: [yo.institucion_id ?? -1] };
}

const COLUMNAS = `a.id, a.tipo, a.titulo, a.objetivo, a.estado, a.fecha_programada, a.fecha_ejecucion, a.participantes,
  a.ugel_id, g.nombre AS ugel, a.institucion_id, i.nombre AS institucion, i.codigo_modular,
  a.responsable_id, r.nombres AS responsable, a.solicitud_id, s.codigo AS solicitud_codigo, a.creado_en,
  (SELECT COUNT(*) FROM compromiso c WHERE c.actividad_id = a.id) AS compromisos_total,
  (SELECT COUNT(*) FROM compromiso c WHERE c.actividad_id = a.id AND c.cumplido = 1) AS compromisos_cumplidos`;
const JOINS = `FROM actividad a
  LEFT JOIN ugel g ON g.id = a.ugel_id
  LEFT JOIN institucion i ON i.id = a.institucion_id
  JOIN usuario r ON r.id = a.responsable_id
  LEFT JOIN solicitud s ON s.id = a.solicitud_id`;

function filtros(yo: Usuario, q: (k: string) => string | undefined) {
  const vis = filtroVisibilidad(yo);
  const conds = [vis.sql];
  const params: unknown[] = [...vis.params];
  const desde = q("desde") ?? "";
  const hasta = q("hasta") ?? "";
  if (fechaValida(desde)) {
    conds.push("a.fecha_programada >= ?");
    params.push(desde);
  }
  if (fechaValida(hasta)) {
    conds.push("a.fecha_programada <= ?");
    params.push(hasta);
  }
  const tipo = q("tipo") ?? "";
  if ((TIPOS_ACTIVIDAD as readonly string[]).includes(tipo)) {
    conds.push("a.tipo = ?");
    params.push(tipo);
  }
  const estado = q("estado") ?? "";
  if (estado === "PENDIENTE_REGISTRO") {
    conds.push("a.estado = 'PROGRAMADA' AND a.fecha_programada < ?");
    params.push(hoyLima());
  } else if (ESTADOS_ACTIVIDAD.includes(estado)) {
    conds.push("a.estado = ?");
    params.push(estado);
  }
  if (q("mias") === "1") {
    conds.push("a.responsable_id = ?");
    params.push(yo.id);
  }
  const texto = (q("q") ?? "").trim().toLowerCase();
  if (texto) {
    conds.push(
      "(lower(a.titulo) LIKE ? OR lower(coalesce(i.nombre, '')) LIKE ?)",
    );
    params.push(`%${texto}%`, `%${texto}%`);
  }
  return { where: `WHERE ${conds.join(" AND ")}`, params };
}

async function cargarVisible(c: Context<AppEnv>) {
  const a = await c.env.DB.prepare(`SELECT ${COLUMNAS} ${JOINS} WHERE a.id = ?`)
    .bind(Number(c.req.param("id")) || 0)
    .first<Actividad & Record<string, unknown>>();
  if (!a || !puedeVerActividad(c.get("usuario")!, a))
    throw new HTTPException(404, { message: "Actividad no encontrada" });
  return a;
}

async function cargarGestionable(c: Context<AppEnv>) {
  const a = await cargarVisible(c);
  if (!puedeGestionarActividad(c.get("usuario")!, a))
    throw new HTTPException(403, {
      message: "No puedes gestionar esta actividad",
    });
  return a;
}

/** Responsable válido para una actividad de esa UGEL (o regional si ugelId es null). */
async function responsableValido(
  db: D1Database,
  id: number,
  ugelId: number | null,
) {
  const u = await db
    .prepare(
      "SELECT id, rol, ugel_id, nombres FROM usuario WHERE id = ? AND activo = 1",
    )
    .bind(id)
    .first<{ id: number; rol: Rol; ugel_id: number | null; nombres: string }>();
  if (!u) return null;
  if (regional(u.rol)) return u;
  return (u.rol === "ESPECIALISTA" || u.rol === "UGEL") &&
    ugelId !== null &&
    u.ugel_id === ugelId
    ? u
    : null;
}

const directoresDe = (institucionId: number | null): [string, unknown[]] => [
  "u.rol = 'DIRECTOR' AND u.institucion_id = ?",
  [institucionId ?? -1],
];

interface Datos {
  tipo: string;
  titulo: string;
  objetivo: string | null;
  fecha_programada: string;
  institucion_id: number | null;
  ugel_id: number | null;
  responsable_id: number;
  solicitud_id: number | null;
}

/** Valida los datos de programación (HU-07.1). `previa` se usa al editar: completa lo que no viene. */
async function validarDatos(
  db: D1Database,
  yo: Usuario,
  b: Record<string, unknown>,
  previa?: Actividad & { objetivo?: unknown; solicitud_id?: unknown },
): Promise<
  { ok: true; data: Datos } | { ok: false; campos: Record<string, string> }
> {
  const campos: Record<string, string> = {};
  const tipo =
    b.tipo === undefined && previa ? previa.tipo : txt(b.tipo).toUpperCase();
  if (!(TIPOS_ACTIVIDAD as readonly string[]).includes(tipo))
    campos.tipo = "Elige un tipo";
  const titulo = (
    b.titulo === undefined && previa ? previa.titulo : txt(b.titulo)
  ).replace(/\s+/g, " ");
  if (titulo.length < 5 || titulo.length > 150)
    campos.titulo = "El título debe tener entre 5 y 150 caracteres";
  const objetivo =
    b.objetivo === undefined && previa
      ? ((previa.objetivo as string | null) ?? null)
      : txt(b.objetivo) || null;
  if (objetivo && objetivo.length > 2000)
    campos.objetivo = "Máximo 2 000 caracteres";
  const fecha =
    b.fecha_programada === undefined && previa
      ? previa.fecha_programada
      : txt(b.fecha_programada);
  if (!fechaValida(fecha)) campos.fecha_programada = "Indica una fecha válida";
  else if (fecha < hoyLima() && (!previa || fecha !== previa.fecha_programada))
    campos.fecha_programada = "La fecha no puede ser pasada";

  const institucionId =
    b.institucion_id === undefined && previa
      ? previa.institucion_id
      : Number(b.institucion_id) || null;
  let ugelId: number | null = null;
  if (institucionId) {
    const ie = await db
      .prepare("SELECT ugel_id FROM institucion WHERE id = ? AND activo = 1")
      .bind(institucionId)
      .first<{ ugel_id: number }>();
    if (!ie) campos.institucion_id = "Selecciona una institución activa";
    else ugelId = ie.ugel_id;
  } else if (CON_INSTITUCION.includes(tipo)) {
    campos.institucion_id = `Una ${TIPO_TEXTO[tipo]} requiere institución`;
  } else if (regional(yo.rol)) {
    ugelId =
      b.ugel_id === undefined && previa
        ? previa.ugel_id
        : Number(b.ugel_id) || null;
  } else {
    ugelId = yo.ugel_id;
  }
  if (
    !regional(yo.rol) &&
    ugelId !== null &&
    ugelId !== yo.ugel_id &&
    !campos.institucion_id
  )
    throw new HTTPException(403, {
      message: "La actividad debe ser de tu UGEL",
    });

  const responsableId =
    yo.rol === "ESPECIALISTA"
      ? (previa?.responsable_id ?? yo.id)
      : b.responsable_id === undefined
        ? (previa?.responsable_id ?? yo.id)
        : Number(b.responsable_id) || 0;
  if (
    yo.rol === "ESPECIALISTA" &&
    b.responsable_id !== undefined &&
    Number(b.responsable_id) !== responsableId
  )
    campos.responsable_id = "Solo puedes programar actividades a tu cargo";
  else if (
    !campos.institucion_id &&
    !(await responsableValido(db, responsableId, ugelId))
  )
    campos.responsable_id = "El responsable no es válido para esa UGEL";

  const solicitudId =
    b.solicitud_id === undefined && previa
      ? ((previa.solicitud_id as number | null) ?? null)
      : Number(b.solicitud_id) || null;
  if (solicitudId) {
    const s = await db
      .prepare("SELECT institucion_id FROM solicitud WHERE id = ?")
      .bind(solicitudId)
      .first<{ institucion_id: number }>();
    if (!s || s.institucion_id !== institucionId)
      campos.solicitud_id = "La solicitud debe ser de la misma institución";
  }

  if (Object.keys(campos).length) return { ok: false, campos };
  return {
    ok: true,
    data: {
      tipo,
      titulo,
      objetivo,
      fecha_programada: fecha,
      institucion_id: institucionId,
      ugel_id: ugelId,
      responsable_id: responsableId,
      solicitud_id: solicitudId,
    },
  };
}

function leerCompromiso(v: unknown):
  | {
      descripcion: string;
      responsable: string | null;
      fecha_limite: string | null;
    }
  | string {
  const o = (v ?? {}) as Record<string, unknown>;
  const descripcion = txt(o.descripcion);
  if (descripcion.length < 5 || descripcion.length > 500)
    return "Cada compromiso debe tener entre 5 y 500 caracteres";
  const fecha = txt(o.fecha_limite);
  if (fecha && !fechaValida(fecha))
    return "Fecha límite de compromiso no válida";
  return {
    descripcion,
    responsable: txt(o.responsable).slice(0, 150) || null,
    fecha_limite: fecha || null,
  };
}

export const actividades = new Hono<AppEnv>()
  .use(
    "*",
    requireRol("ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR", "DOCENTE"),
  )

  // HU-07.2
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const f = filtros(yo, (k) => c.req.query(k));
    // Con rango (calendario) se devuelve todo el rango; sin rango, paginado.
    const calendario =
      fechaValida(c.req.query("desde") ?? "") &&
      fechaValida(c.req.query("hasta") ?? "");
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const limite = calendario ? 500 : POR_PAGINA;
    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT ${COLUMNAS} ${JOINS} ${f.where}
         ORDER BY a.fecha_programada ${calendario ? "ASC" : "DESC"}, a.id DESC LIMIT ? OFFSET ?`,
      ).bind(...f.params, limite, calendario ? 0 : (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(
        `SELECT COUNT(*) AS n FROM actividad a LEFT JOIN institucion i ON i.id = a.institucion_id ${f.where}`,
      ).bind(...f.params),
    ]);
    return c.json({
      datos: lista.results,
      total: (total.results[0] as { n: number }).n,
      pagina,
      por_pagina: limite,
      hoy: hoyLima(),
    });
  })

  // HU-07.6
  .get("/exportar", async (c) => {
    const f = filtros(c.get("usuario")!, (k) => c.req.query(k));
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} ${JOINS} ${f.where} ORDER BY a.fecha_programada DESC LIMIT ?`,
    )
      .bind(...f.params, LIMITE_EXPORTACION)
      .all();
    return c.json(results);
  })

  .get(
    "/responsables",
    requireRol("ADMIN", "DREA", "UGEL", "ESPECIALISTA"),
    async (c) => {
      const yo = c.get("usuario")!;
      const ugel = regional(yo.rol)
        ? Number(c.req.query("ugel_id")) || null
        : yo.ugel_id;
      const { results } = await c.env.DB.prepare(
        `SELECT id, nombres, rol, ugel_id FROM usuario
       WHERE activo = 1 AND (rol IN ('DREA','ADMIN') OR (rol IN ('ESPECIALISTA','UGEL') AND ugel_id = ?))
       ORDER BY CASE rol WHEN 'ESPECIALISTA' THEN 0 WHEN 'UGEL' THEN 1 ELSE 2 END, nombres LIMIT 300`,
      )
        .bind(ugel ?? -1)
        .all();
      return c.json(results);
    },
  )

  // HU-07.1
  .post("/", requireRol("ADMIN", "DREA", "UGEL", "ESPECIALISTA"), async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const v = await validarDatos(db, yo, b);
    if (!v.ok)
      return c.json({ error: "Revisa los datos", campos: v.campos }, 400);
    const d = v.data;
    const fila = await db
      .prepare(
        `INSERT INTO actividad (tipo, titulo, objetivo, fecha_programada, institucion_id, ugel_id, responsable_id,
           solicitud_id, creado_por, actualizado_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now')) RETURNING id`,
      )
      .bind(
        d.tipo,
        d.titulo,
        d.objetivo,
        d.fecha_programada,
        d.institucion_id,
        d.ugel_id,
        d.responsable_id,
        d.solicitud_id,
        yo.id,
      )
      .first<{ id: number }>();
    const id = fila!.id;
    const enlace = `#actividades/${id}`;
    const [dirCond, dirParams] = directoresDe(d.institucion_id);
    await db.batch([
      auditar(db, {
        usuarioId: yo.id,
        accion: "programar",
        entidad: "actividad",
        entidadId: id,
        detalle: d,
        ip: c.req.header("cf-connecting-ip"),
      }),
      avisar(db, {
        condicion: "u.id = ?",
        params: [d.responsable_id],
        mensaje: `${yo.nombres} te asignó la ${TIPO_TEXTO[d.tipo]} «${d.titulo}» del ${ddmm(d.fecha_programada)}`,
        enlace,
        tipo: "actividad",
        actorId: yo.id,
      }),
      avisar(db, {
        condicion: dirCond,
        params: dirParams,
        mensaje: `Se programó una ${TIPO_TEXTO[d.tipo]} a tu institución el ${ddmm(d.fecha_programada)}: «${d.titulo}»`,
        enlace,
        tipo: "actividad",
        actorId: yo.id,
      }),
    ]);
    return c.json({ id }, 201);
  })

  .get("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const a = await cargarVisible(c);
    const [compromisos, creador] = await c.env.DB.batch([
      c.env.DB.prepare(
        "SELECT id, descripcion, responsable, fecha_limite, cumplido, cumplido_en FROM compromiso WHERE actividad_id = ? ORDER BY id",
      ).bind(a.id),
      c.env.DB.prepare(
        `SELECT a.motivo_cancelacion, a.actualizado_en, a.resultados, u.nombres AS creado_por
         FROM actividad a LEFT JOIN usuario u ON u.id = a.creado_por WHERE a.id = ?`,
      ).bind(a.id),
    ]);
    return c.json({
      ...a,
      ...(creador.results[0] as object),
      compromisos: compromisos.results,
      puede_gestionar: puedeGestionarActividad(yo, a),
      hoy: hoyLima(),
    });
  })

  // HU-07.5: editar o reprogramar
  .patch("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const a = await cargarGestionable(c);
    if (a.estado !== "PROGRAMADA")
      throw new HTTPException(409, {
        message: "Solo se editan actividades programadas",
      });
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const v = await validarDatos(db, yo, b, a);
    if (!v.ok)
      return c.json({ error: "Revisa los datos", campos: v.campos }, 400);
    const d = v.data;
    const r = await db
      .prepare(
        `UPDATE actividad SET tipo = ?, titulo = ?, objetivo = ?, fecha_programada = ?, institucion_id = ?, ugel_id = ?,
           responsable_id = ?, solicitud_id = ?, actualizado_en = datetime('now')
         WHERE id = ? AND estado = 'PROGRAMADA'`,
      )
      .bind(
        d.tipo,
        d.titulo,
        d.objetivo,
        d.fecha_programada,
        d.institucion_id,
        d.ugel_id,
        d.responsable_id,
        d.solicitud_id,
        a.id,
      )
      .run();
    if (!r.meta.changes)
      throw new HTTPException(409, {
        message: "La actividad cambió mientras tanto",
      });
    const reprogramada = d.fecha_programada !== a.fecha_programada;
    const enlace = `#actividades/${a.id}`;
    const [dirCond, dirParams] = directoresDe(d.institucion_id);
    await db.batch([
      auditar(db, {
        usuarioId: yo.id,
        accion: reprogramada ? "reprogramar" : "editar",
        entidad: "actividad",
        entidadId: a.id,
        detalle: {
          antes: {
            fecha: a.fecha_programada,
            responsable_id: a.responsable_id,
          },
          despues: d,
        },
        ip: c.req.header("cf-connecting-ip"),
      }),
      ...(reprogramada
        ? [
            avisar(db, {
              condicion: dirCond,
              params: dirParams,
              mensaje: `La ${TIPO_TEXTO[d.tipo]} «${d.titulo}» se reprogramó para el ${ddmm(d.fecha_programada)}`,
              enlace,
              tipo: "actividad",
              actorId: yo.id,
            }),
          ]
        : []),
      ...(d.responsable_id !== a.responsable_id
        ? [
            avisar(db, {
              condicion: "u.id = ?",
              params: [d.responsable_id],
              mensaje: `${yo.nombres} te asignó la ${TIPO_TEXTO[d.tipo]} «${d.titulo}» del ${ddmm(d.fecha_programada)}`,
              enlace,
              tipo: "actividad",
              actorId: yo.id,
            }),
          ]
        : []),
    ]);
    return c.json({ ok: true });
  })

  // HU-07.3
  .post("/:id/ejecutar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const a = await cargarGestionable(c);
    if (a.estado !== "PROGRAMADA")
      throw new HTTPException(409, {
        message: "La actividad ya fue ejecutada o cancelada",
      });
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const campos: Record<string, string> = {};
    const fecha = txt(b.fecha_ejecucion);
    if (!fechaValida(fecha))
      campos.fecha_ejecucion = "Indica la fecha de ejecución";
    else if (fecha > hoyLima())
      campos.fecha_ejecucion = "La fecha de ejecución no puede ser futura";
    const resultados = txt(b.resultados);
    if (resultados.length < 10 || resultados.length > 5000)
      campos.resultados = "Describe los resultados (10 a 5 000 caracteres)";
    const participantes =
      b.participantes === undefined || b.participantes === ""
        ? null
        : Number(b.participantes);
    if (
      participantes !== null &&
      (!Number.isInteger(participantes) ||
        participantes < 0 ||
        participantes > 100000)
    )
      campos.participantes = "Número de participantes no válido";
    const lista = Array.isArray(b.compromisos) ? b.compromisos : [];
    if (lista.length > MAX_COMPROMISOS)
      campos.compromisos = `Máximo ${MAX_COMPROMISOS} compromisos`;
    const compromisos = lista.map(leerCompromiso);
    const malo = compromisos.find((x) => typeof x === "string");
    if (malo) campos.compromisos = malo as string;
    if (Object.keys(campos).length)
      return c.json({ error: "Revisa los datos", campos }, 400);

    const ok = compromisos as Exclude<
      ReturnType<typeof leerCompromiso>,
      string
    >[];
    const res = await db.batch([
      db
        .prepare(
          `UPDATE actividad SET estado = 'EJECUTADA', fecha_ejecucion = ?, resultados = ?, participantes = ?,
             actualizado_en = datetime('now') WHERE id = ? AND estado = 'PROGRAMADA'`,
        )
        .bind(fecha, resultados, participantes, a.id),
      // Los compromisos solo se insertan si la actividad cambió de estado en este mismo lote.
      ...(ok.length
        ? [
            db
              .prepare(
                `INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite)
                 SELECT ?, j.value ->> 'descripcion', j.value ->> 'responsable', j.value ->> 'fecha_limite'
                 FROM json_each(?) j WHERE changes() > 0`,
              )
              .bind(a.id, JSON.stringify(ok)),
          ]
        : []),
      auditar(db, {
        usuarioId: yo.id,
        accion: "ejecutar",
        entidad: "actividad",
        entidadId: a.id,
        detalle: {
          fecha_ejecucion: fecha,
          participantes,
          compromisos: ok.length,
        },
        ip: c.req.header("cf-connecting-ip"),
      }),
    ]);
    if (!res[0].meta.changes)
      throw new HTTPException(409, {
        message: "La actividad cambió mientras tanto",
      });
    return c.json({ ok: true });
  })

  // HU-07.5
  .post("/:id/cancelar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const a = await cargarGestionable(c);
    if (a.estado !== "PROGRAMADA")
      throw new HTTPException(409, {
        message: "Solo se cancelan actividades programadas",
      });
    const motivo = await leerMotivo(c.req);
    const [dirCond, dirParams] = directoresDe(a.institucion_id);
    const res = await db.batch([
      db
        .prepare(
          `UPDATE actividad SET estado = 'CANCELADA', motivo_cancelacion = ?, actualizado_en = datetime('now')
           WHERE id = ? AND estado = 'PROGRAMADA'`,
        )
        .bind(motivo, a.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: "cancelar",
        entidad: "actividad",
        entidadId: a.id,
        detalle: { motivo },
        ip: c.req.header("cf-connecting-ip"),
      }),
      avisar(db, {
        condicion: `(${dirCond} OR u.id = ?)`,
        params: [...dirParams, a.responsable_id],
        mensaje: `Se canceló la ${TIPO_TEXTO[a.tipo]} «${a.titulo}» del ${ddmm(a.fecha_programada)}`,
        enlace: `#actividades/${a.id}`,
        tipo: "actividad",
        actorId: yo.id,
      }),
    ]);
    if (!res[0].meta.changes)
      throw new HTTPException(409, {
        message: "La actividad cambió mientras tanto",
      });
    return c.json({ ok: true });
  })

  // HU-07.4
  .post("/:id/compromisos", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const a = await cargarGestionable(c);
    if (a.estado !== "EJECUTADA")
      throw new HTTPException(409, {
        message: "Los compromisos se registran en actividades ejecutadas",
      });
    const comp = leerCompromiso(await c.req.json().catch(() => ({})));
    if (typeof comp === "string")
      throw new HTTPException(400, { message: comp });
    const n = await db
      .prepare("SELECT COUNT(*) AS n FROM compromiso WHERE actividad_id = ?")
      .bind(a.id)
      .first<{ n: number }>();
    if ((n?.n ?? 0) >= MAX_COMPROMISOS * 2)
      throw new HTTPException(400, {
        message: "La actividad ya tiene demasiados compromisos",
      });
    const fila = await db
      .prepare(
        "INSERT INTO compromiso (actividad_id, descripcion, responsable, fecha_limite) VALUES (?, ?, ?, ?) RETURNING id",
      )
      .bind(a.id, comp.descripcion, comp.responsable, comp.fecha_limite)
      .first<{ id: number }>();
    await auditar(db, {
      usuarioId: yo.id,
      accion: "agregar_compromiso",
      entidad: "actividad",
      entidadId: a.id,
      detalle: comp,
      ip: c.req.header("cf-connecting-ip"),
    }).run();
    return c.json({ id: fila!.id }, 201);
  })

  .patch("/:id/compromisos/:cid", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const a = await cargarGestionable(c);
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    if (typeof b.cumplido !== "boolean")
      throw new HTTPException(400, {
        message: "Indica si el compromiso está cumplido",
      });
    const cid = Number(c.req.param("cid")) || 0;
    const res = await db.batch([
      db
        .prepare(
          `UPDATE compromiso SET cumplido = ?, cumplido_en = CASE WHEN ? = 1 THEN datetime('now') END
           WHERE id = ? AND actividad_id = ?`,
        )
        .bind(b.cumplido ? 1 : 0, b.cumplido ? 1 : 0, cid, a.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: b.cumplido ? "cumplir_compromiso" : "reabrir_compromiso",
        entidad: "actividad",
        entidadId: a.id,
        detalle: { compromiso_id: cid },
        ip: c.req.header("cf-connecting-ip"),
      }),
    ]);
    if (!res[0].meta.changes)
      throw new HTTPException(404, { message: "Compromiso no encontrado" });
    return c.json({ ok: true });
  });
