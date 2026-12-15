import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { LIMITE_EXPORTACION } from "../lib/http";
import { hoyLima, sumarDias, sumarDiasHabiles } from "../lib/fechas";
import {
  ACCIONES,
  ESTADOS,
  FINALES,
  REGLAS,
  accionesPermitidas,
  evaluar,
  filtroVisibilidad,
  puedeVer,
  rolesResponsables,
  type Accion,
  type SolicitudFlujo,
} from "../lib/flujo";
import { PRIORIDADES, TIPOS_SERVICIO } from "../lib/validacion";
import { notificacionesDe } from "../lib/notificaciones";

const POR_PAGINA = 20;
const VISTAS = [
  "todas",
  "mias",
  "por_derivar",
  "asignadas",
  "vencidas",
  "por_vencer",
];
/** Estados en los que la solicitud aún espera atención (cuenta para plazos). */
const SIN_ATENDER = "s.estado NOT IN ('ATENDIDA','CERRADA','ANULADA')";

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export interface SolicitudFila extends SolicitudFlujo {
  id: number;
  codigo: string;
  tipo: string;
  asunto: string;
  prioridad: string;
  fecha_limite: string | null;
}

const COLUMNAS = `s.id, s.codigo, s.tipo, s.asunto, s.prioridad, s.estado, s.instancia, s.fecha_limite, s.creado_en,
  s.actualizado_en, s.ugel_id, g.nombre AS ugel, s.institucion_id, i.nombre AS institucion, i.codigo_modular,
  s.servicio_id, sv.nombre AS servicio, s.area_id, a.nombre AS area, s.solicitante_id, us.nombres AS solicitante,
  s.responsable_id, ur.nombres AS responsable, s.satisfaccion, s.atendido_en, s.cerrado_en`;
const JOINS = `FROM solicitud s
  JOIN ugel g ON g.id = s.ugel_id
  JOIN institucion i ON i.id = s.institucion_id
  LEFT JOIN servicio sv ON sv.id = s.servicio_id
  LEFT JOIN area a ON a.id = s.area_id
  JOIN usuario us ON us.id = s.solicitante_id
  LEFT JOIN usuario ur ON ur.id = s.responsable_id`;

/** Filtros de la bandeja (HU-05.2). La visibilidad por rol se aplica siempre. */
function filtros(yo: Usuario, q: (k: string) => string | undefined) {
  const vis = filtroVisibilidad(yo);
  const conds = [vis.sql];
  const params: unknown[] = [...vis.params];
  const vista = VISTAS.includes(q("vista") ?? "") ? q("vista")! : "todas";
  const finales = `('${FINALES.join("','")}')`;
  if (vista === "mias") {
    conds.push("s.solicitante_id = ?");
    params.push(yo.id);
  } else if (vista === "asignadas") {
    conds.push(`s.responsable_id = ? AND s.estado NOT IN ${finales}`);
    params.push(yo.id);
  } else if (vista === "por_derivar") {
    conds.push("s.estado = 'REGISTRADA'");
    if (yo.rol === "UGEL") conds.push("s.instancia = 'UGEL'");
    else if (yo.rol === "ADMIN" || yo.rol === "DREA")
      conds.push("s.instancia = 'DREA'");
    else conds.push("1 = 0");
  } else if (vista === "vencidas") {
    conds.push(`s.fecha_limite < ? AND ${SIN_ATENDER}`);
    params.push(hoyLima());
  } else if (vista === "por_vencer") {
    conds.push(`s.fecha_limite BETWEEN ? AND ? AND ${SIN_ATENDER}`);
    params.push(hoyLima(), sumarDias(hoyLima(), 2));
  }
  const estado = q("estado") ?? "";
  if ((ESTADOS as readonly string[]).includes(estado)) {
    conds.push("s.estado = ?");
    params.push(estado);
  }
  const tipo = q("tipo") ?? "";
  if ((TIPOS_SERVICIO as readonly string[]).includes(tipo)) {
    conds.push("s.tipo = ?");
    params.push(tipo);
  }
  const texto = (q("q") ?? "").trim().toLowerCase();
  if (texto) {
    conds.push("(lower(s.asunto) LIKE ? OR lower(s.codigo) LIKE ?)");
    params.push(`%${texto}%`, `%${texto}%`);
  }
  return { where: `WHERE ${conds.join(" AND ")}`, params };
}

async function cargar(db: D1Database, id: number) {
  return db
    .prepare(
      `SELECT ${COLUMNAS}, s.descripcion, s.respuesta, sv.plazo_dias ${JOINS} WHERE s.id = ?`,
    )
    .bind(id)
    .first<SolicitudFila & Record<string, unknown>>();
}

/** Carga la solicitud y comprueba que el usuario la pueda ver (si no, 404: no revela que existe). */
async function cargarVisible(c: Context<AppEnv>) {
  const s = await cargar(c.env.DB, Number(c.req.param("id")));
  if (!s || !puedeVer(c.get("usuario")!, s))
    throw new HTTPException(404, { message: "Solicitud no encontrada" });
  return s;
}

export const solicitudes = new Hono<AppEnv>()
  .use(
    "*",
    requireRol("ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR", "DOCENTE"),
  )

  // HU-05.2
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const f = filtros(yo, (k) => c.req.query(k));
    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT ${COLUMNAS} ${JOINS} ${f.where} ORDER BY s.creado_en DESC, s.id DESC LIMIT ? OFFSET ?`,
      ).bind(...f.params, POR_PAGINA, (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(`SELECT COUNT(*) AS n FROM solicitud s ${f.where}`).bind(
        ...f.params,
      ),
    ]);
    return c.json({
      datos: lista.results,
      total: (total.results[0] as { n: number }).n,
      pagina,
      por_pagina: POR_PAGINA,
      hoy: hoyLima(),
    });
  })

  // HU-05.7
  .get("/exportar", async (c) => {
    const f = filtros(c.get("usuario")!, (k) => c.req.query(k));
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} ${JOINS} ${f.where} ORDER BY s.creado_en DESC LIMIT ?`,
    )
      .bind(...f.params, LIMITE_EXPORTACION)
      .all();
    return c.json(results);
  })

  // HU-05.1
  .post("/", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const campos: Record<string, string> = {};
    const asunto = txt(b.asunto).replace(/\s+/g, " ");
    const descripcion = txt(b.descripcion);
    if (asunto.length < 5 || asunto.length > 150)
      campos.asunto = "El asunto debe tener entre 5 y 150 caracteres";
    if (descripcion.length < 10 || descripcion.length > 3000)
      campos.descripcion =
        "La descripción debe tener entre 10 y 3 000 caracteres";

    const servicio = await db
      .prepare(
        "SELECT id, tipo, prioridad, area_id, instancia, plazo_dias FROM servicio WHERE id = ? AND activo = 1",
      )
      .bind(Number(b.servicio_id) || 0)
      .first<{
        id: number;
        tipo: string;
        prioridad: string;
        area_id: number | null;
        instancia: string;
        plazo_dias: number;
      }>();
    if (!servicio) campos.servicio_id = "Selecciona un servicio activo";

    const propia = yo.rol === "DIRECTOR" || yo.rol === "DOCENTE";
    const institucionId = propia
      ? yo.institucion_id
      : Number(b.institucion_id) || 0;
    const ie = institucionId
      ? await db
          .prepare(
            "SELECT id, ugel_id FROM institucion WHERE id = ? AND activo = 1",
          )
          .bind(institucionId)
          .first<{ id: number; ugel_id: number }>()
      : null;
    if (!ie)
      campos.institucion_id = propia
        ? "Tu cuenta no tiene una institución activa asignada"
        : "Selecciona una institución activa";
    else if (
      (yo.rol === "UGEL" || yo.rol === "ESPECIALISTA") &&
      ie.ugel_id !== yo.ugel_id
    )
      throw new HTTPException(403, {
        message: "La institución no es de tu UGEL",
      });

    if (Object.keys(campos).length)
      return c.json({ error: "Revisa los datos", campos }, 400);

    const hoy = hoyLima();
    const fechaLimite = sumarDiasHabiles(hoy, servicio!.plazo_dias);
    const fila = await db
      .prepare(
        `INSERT INTO solicitud (codigo, tipo, asunto, descripcion, prioridad, estado, servicio_id, institucion_id, ugel_id,
           area_id, solicitante_id, fecha_limite, instancia)
         VALUES (?, ?, ?, ?, ?, 'REGISTRADA', ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      )
      .bind(
        `TMP-${crypto.randomUUID()}`,
        servicio!.tipo,
        asunto,
        descripcion,
        servicio!.prioridad,
        servicio!.id,
        ie!.id,
        ie!.ugel_id,
        servicio!.area_id,
        yo.id,
        fechaLimite,
        servicio!.instancia,
      )
      .first<{ id: number }>();
    const codigo = `SOL-${hoy.slice(0, 4)}-${String(fila!.id).padStart(6, "0")}`;
    const nueva: SolicitudFlujo = {
      estado: "REGISTRADA",
      instancia: servicio!.instancia as "UGEL" | "DREA",
      ugel_id: ie!.ugel_id,
      institucion_id: ie!.id,
      solicitante_id: yo.id,
      responsable_id: null,
    };
    await db.batch([
      db
        .prepare("UPDATE solicitud SET codigo = ? WHERE id = ?")
        .bind(codigo, fila!.id),
      historial(db, fila!.id, yo.id, "crear", null, "REGISTRADA", null, null),
      ...(await notificacionesDe(
        db,
        "crear",
        { id: fila!.id, codigo, asunto, ...nueva },
        yo,
      )),
    ]);
    return c.json({ id: fila!.id, codigo, fecha_limite: fechaLimite }, 201);
  })

  // HU-06.4: resumen de seguimiento para el inicio
  .get("/resumen", async (c) => {
    const yo = c.get("usuario")!;
    const vis = filtroVisibilidad(yo);
    const hoy = hoyLima();
    const finales = `('${FINALES.join("','")}')`;
    const gestorUgel = yo.rol === "UGEL";
    const regional = yo.rol === "ADMIN" || yo.rol === "DREA";
    const porDerivar = gestorUgel
      ? "s.instancia = 'UGEL' AND s.ugel_id = ?"
      : regional
        ? "s.instancia = 'DREA' AND ? IS NOT NULL"
        : "0 AND ? IS NOT NULL";
    const mias =
      yo.rol === "DIRECTOR"
        ? "(s.solicitante_id = ? OR s.institucion_id = ?)"
        : "(s.solicitante_id = ? AND ? IS NOT NULL)";
    const [totales, porEstado] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT
           COALESCE(SUM(s.responsable_id = ? AND s.estado NOT IN ${finales}), 0) AS por_atender,
           COALESCE(SUM(s.estado = 'REGISTRADA' AND ${porDerivar}), 0) AS por_derivar,
           COALESCE(SUM(s.fecha_limite < ? AND ${SIN_ATENDER}), 0) AS vencidas,
           COALESCE(SUM(s.fecha_limite BETWEEN ? AND ? AND ${SIN_ATENDER}), 0) AS por_vencer,
           COALESCE(SUM(${mias} AND s.estado NOT IN ${finales}), 0) AS mis_abiertas
         FROM solicitud s WHERE ${vis.sql}`,
      ).bind(
        yo.id,
        yo.ugel_id ?? 0,
        hoy,
        hoy,
        sumarDias(hoy, 2),
        yo.id,
        yo.institucion_id ?? 0,
        ...vis.params,
      ),
      c.env.DB.prepare(
        `SELECT s.estado, COUNT(*) AS n FROM solicitud s WHERE ${vis.sql} GROUP BY s.estado`,
      ).bind(...vis.params),
    ]);
    return c.json({
      ...(totales.results[0] as Record<string, number>),
      gestor: gestorUgel || regional,
      por_estado: Object.fromEntries(
        (porEstado.results as { estado: string; n: number }[]).map((f) => [
          f.estado,
          f.n,
        ]),
      ),
    });
  })

  // HU-05.3
  .get("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const s = await cargarVisible(c);
    const { results } = await c.env.DB.prepare(
      `SELECT h.accion, h.estado_antes, h.estado_nuevo, h.comentario, h.detalle, h.creado_en, u.nombres AS usuario, u.rol
       FROM solicitud_historial h JOIN usuario u ON u.id = h.usuario_id
       WHERE h.solicitud_id = ? ORDER BY h.id`,
    )
      .bind(s.id)
      .all<{ detalle: string | null }>();
    return c.json({
      ...s,
      hoy: hoyLima(),
      historial: results.map((h) => ({
        ...h,
        detalle: h.detalle ? JSON.parse(h.detalle) : null,
      })),
      acciones: accionesPermitidas(yo, s),
      puede_comentar: s.estado !== "ANULADA",
    });
  })

  // HU-05.4: candidatos a responsable
  .get("/:id/responsables", async (c) => {
    const s = await cargarVisible(c);
    const roles = rolesResponsables(s.instancia);
    const { results } = await c.env.DB.prepare(
      `SELECT id, nombres, rol FROM usuario WHERE activo = 1 AND rol IN (${roles.map(() => "?").join(",")})
         AND (? = 'DREA' OR ugel_id = ?) ORDER BY rol DESC, nombres LIMIT 200`,
    )
      .bind(...roles, s.instancia, s.ugel_id)
      .all();
    return c.json(results);
  })

  // HU-06.3: comentario sin cambio de estado
  .post("/:id/comentarios", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargarVisible(c);
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const comentario = txt(b.comentario);
    if (comentario.length < 2 || comentario.length > 2000)
      throw new HTTPException(400, {
        message: "El comentario debe tener entre 2 y 2 000 caracteres",
      });
    // El UPDATE comprueba que no esté anulada; el historial y los avisos dependen de él.
    const [cambio] = await db.batch([
      db
        .prepare(
          "UPDATE solicitud SET actualizado_en = datetime('now') WHERE id = ? AND estado != 'ANULADA'",
        )
        .bind(s.id),
      historial(
        db,
        s.id,
        yo.id,
        "comentar",
        s.estado,
        s.estado,
        comentario,
        null,
      ),
      ...(await notificacionesDe(
        db,
        "comentar",
        { ...s, asunto: s.asunto },
        yo,
      )),
    ]);
    if (!cambio.meta.changes)
      throw new HTTPException(409, {
        message: "No se puede comentar una solicitud anulada",
      });
    return c.json({ ok: true }, 201);
  })

  // HU-05.4 a HU-05.6: acciones del flujo
  .post("/:id/:accion", async (c) => {
    const accion = c.req.param("accion") as Accion;
    if (!ACCIONES.includes(accion))
      throw new HTTPException(404, { message: "Acción desconocida" });
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargarVisible(c);
    const veredicto = evaluar(yo, s, accion);
    if (veredicto === "sin_permiso")
      throw new HTTPException(403, { message: "No puedes hacer esa acción" });
    if (veredicto === "estado")
      throw new HTTPException(409, {
        message: `No se puede ${accion} una solicitud ${s.estado.toLowerCase().replace("_", " ")}`,
      });

    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const comentario = txt(b.comentario ?? b.motivo).slice(0, 2000) || null;
    const exigir = (valor: string | null, mensaje: string) => {
      if (!valor || valor.length < 5)
        throw new HTTPException(400, { message: mensaje });
    };

    const hacia = REGLAS[accion].hacia;
    const sets: string[] = ["estado = ?", "actualizado_en = datetime('now')"];
    const valores: unknown[] = [hacia];
    let detalle: Record<string, unknown> | null = null;
    let despues: SolicitudFlujo = { ...s, estado: hacia };

    switch (accion) {
      case "derivar": {
        const responsable = await db
          .prepare(
            "SELECT id, nombres, rol, ugel_id FROM usuario WHERE id = ? AND activo = 1",
          )
          .bind(Number(b.responsable_id) || 0)
          .first<{
            id: number;
            nombres: string;
            rol: string;
            ugel_id: number | null;
          }>();
        const valido =
          responsable &&
          rolesResponsables(s.instancia).includes(responsable.rol as never) &&
          (s.instancia === "DREA" || responsable.ugel_id === s.ugel_id);
        if (!valido)
          throw new HTTPException(400, {
            message: "El responsable no es válido para esta solicitud",
          });
        sets.push("responsable_id = ?");
        valores.push(responsable.id);
        detalle = { responsable: responsable.nombres };
        const prioridad = txt(b.prioridad).toUpperCase();
        if (prioridad && prioridad !== s.prioridad) {
          if (!(PRIORIDADES as readonly string[]).includes(prioridad))
            throw new HTTPException(400, { message: "Prioridad no válida" });
          sets.push("prioridad = ?");
          valores.push(prioridad);
          detalle.prioridad = prioridad;
        }
        despues = { ...despues, responsable_id: responsable.id };
        break;
      }
      case "escalar":
        exigir(comentario, "Explica por qué se escala a la DREA");
        sets.push("instancia = 'DREA'", "responsable_id = NULL");
        despues = { ...despues, instancia: "DREA", responsable_id: null };
        break;
      case "observar":
        exigir(comentario, "Indica qué información falta");
        break;
      case "subsanar":
        exigir(comentario, "Describe cómo subsanaste la observación");
        break;
      case "reabrir":
        exigir(comentario, "Indica por qué no estás conforme");
        sets.push("atendido_en = NULL");
        break;
      case "anular":
        exigir(comentario, "Indica el motivo (mínimo 5 caracteres)");
        sets.push("cerrado_en = datetime('now')");
        break;
      case "atender": {
        const respuesta = txt(b.respuesta).slice(0, 5000);
        exigir(respuesta, "Escribe la respuesta (mínimo 5 caracteres)");
        sets.push("respuesta = ?", "atendido_en = datetime('now')");
        valores.push(respuesta);
        break;
      }
      case "cerrar": {
        const satisfaccion = Number(b.satisfaccion);
        if (
          !Number.isInteger(satisfaccion) ||
          satisfaccion < 1 ||
          satisfaccion > 5
        )
          throw new HTTPException(400, {
            message: "Califica la atención de 1 a 5",
          });
        sets.push("satisfaccion = ?", "cerrado_en = datetime('now')");
        valores.push(satisfaccion);
        detalle = { satisfaccion };
        break;
      }
    }

    // El estado se vuelve a comprobar en el UPDATE: si otra persona actuó antes, no cambia nada,
    // y el historial y los avisos tampoco se insertan (usan `WHERE changes() > 0`).
    const cambio = db
      .prepare(
        `UPDATE solicitud SET ${sets.join(", ")} WHERE id = ? AND estado = ?`,
      )
      .bind(...valores, s.id, s.estado);
    const resultado = await db.batch([
      cambio,
      historial(db, s.id, yo.id, accion, s.estado, hacia, comentario, detalle),
      ...(await notificacionesDe(
        db,
        accion,
        { ...despues, id: s.id, codigo: s.codigo, asunto: s.asunto },
        yo,
      )),
    ]);
    if (!resultado[0].meta.changes)
      throw new HTTPException(409, {
        message: "La solicitud cambió mientras tanto. Vuelve a cargarla.",
      });
    return c.json({ ok: true, estado: hacia });
  });

/**
 * Fila del historial. Se inserta solo si la sentencia anterior del lote cambió filas
 * (`changes() > 0`): así un cambio de estado que no ocurrió no deja rastro.
 */
function historial(
  db: D1Database,
  solicitudId: number,
  usuarioId: number,
  accion: string,
  antes: string | null,
  nuevo: string,
  comentario: string | null,
  detalle: unknown,
) {
  return db
    .prepare(
      `INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle)
       SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0`,
    )
    .bind(
      solicitudId,
      usuarioId,
      accion,
      antes,
      nuevo,
      comentario,
      detalle ? JSON.stringify(detalle) : null,
    );
}
