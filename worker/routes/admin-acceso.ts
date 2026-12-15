import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Rol } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";

const POR_PAGINA = 20;
const ESTADOS = ["PENDIENTE", "APROBADA", "RECHAZADA"];
const NIVELES = ["INICIAL", "PRIMARIA", "SECUNDARIA", "CETPRO", "OTRO"];

interface SolicitudAcceso {
  id: number;
  email: string;
  nombres: string;
  ugel_id: number;
  codigo_modular: string | null;
  nombre_institucion: string | null;
  estado: string;
}

/** Roles que cada revisor puede asignar (spec 01, sección 2). */
function rolesAsignables(rol: Rol): Rol[] {
  if (rol === "ADMIN") return ["ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR"];
  if (rol === "DREA") return ["DREA", "UGEL", "ESPECIALISTA", "DIRECTOR"];
  return ["ESPECIALISTA", "DIRECTOR"];
}

export const adminAcceso = new Hono<AppEnv>()
  .use("/*", requireRol("ADMIN", "DREA", "UGEL"))

  // Spec 01, HU-01.2
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const estado = ESTADOS.includes(c.req.query("estado") ?? "") ? c.req.query("estado")! : "PENDIENTE";
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const filtroUgel = yo.rol === "UGEL" ? yo.ugel_id : null;

    const where = "WHERE s.estado = ?1 AND (?2 IS NULL OR s.ugel_id = ?2)";
    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT s.id, s.codigo, s.nombres, s.dni, s.email, s.celular, s.cargo, s.ugel_id, u.nombre AS ugel,
                s.codigo_modular, s.nombre_institucion, s.motivo, s.estado, s.comentario_revision, s.creado_en, s.revisado_en
         FROM solicitud_acceso s JOIN ugel u ON u.id = s.ugel_id ${where}
         ORDER BY s.creado_en DESC, s.id DESC LIMIT ?3 OFFSET ?4`,
      ).bind(estado, filtroUgel, POR_PAGINA, (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(`SELECT COUNT(*) AS n FROM solicitud_acceso s ${where}`).bind(estado, filtroUgel),
    ]);
    return c.json({ datos: lista.results, total: (total.results[0] as { n: number }).n, pagina, por_pagina: POR_PAGINA });
  })

  // Spec 01, HU-01.3
  .post("/:id/aprobar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargarPendiente(db, Number(c.req.param("id")), yo.rol, yo.ugel_id);
    const body = (await c.req.json().catch(() => ({}))) as {
      rol?: Rol;
      ugel_id?: number | null;
      institucion_id?: number | null;
      nueva_institucion?: { nivel?: string; distrito?: string } | null;
    };

    const rol = body.rol as Rol;
    if (!rolesAsignables(yo.rol).includes(rol)) throw new HTTPException(403, { message: "No puedes asignar ese rol" });

    const ugelId = rol === "ADMIN" || rol === "DREA" ? null : Number(body.ugel_id ?? s.ugel_id);
    if (yo.rol === "UGEL" && ugelId !== yo.ugel_id) throw new HTTPException(403, { message: "Fuera de tu UGEL" });
    if (ugelId !== null && !(await db.prepare("SELECT 1 FROM ugel WHERE id = ?1").bind(ugelId).first()))
      return c.json({ error: "UGEL no existe" }, 400);

    const stmts: D1PreparedStatement[] = [];
    let institucionId: number | null = null;
    let codigoNueva: string | null = null;

    if (rol === "DIRECTOR") {
      if (body.institucion_id) {
        const ie = await db
          .prepare("SELECT id, ugel_id FROM institucion WHERE id = ?1")
          .bind(body.institucion_id)
          .first<{ id: number; ugel_id: number }>();
        if (!ie || ie.ugel_id !== ugelId) return c.json({ error: "La institución no pertenece a esa UGEL" }, 400);
        institucionId = ie.id;
      } else if (body.nueva_institucion) {
        const { nivel = "", distrito = "" } = body.nueva_institucion;
        if (!s.codigo_modular || !s.nombre_institucion) return c.json({ error: "La solicitud no trae datos de institución" }, 400);
        if (!NIVELES.includes(nivel) || distrito.trim().length < 3) return c.json({ error: "Indica nivel y distrito" }, 400);
        const ya = await db.prepare("SELECT id FROM institucion WHERE codigo_modular = ?1").bind(s.codigo_modular).first();
        if (ya) return c.json({ error: "Ese código modular ya existe; selecciónalo de la lista" }, 409);
        stmts.push(
          db
            .prepare("INSERT INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id) VALUES (?1, ?2, ?3, ?4, ?5)")
            .bind(s.codigo_modular, s.nombre_institucion, nivel, distrito.trim(), ugelId),
        );
        codigoNueva = s.codigo_modular;
      } else {
        return c.json({ error: "Un director necesita una institución" }, 400);
      }
    }

    if (await db.prepare("SELECT 1 FROM usuario WHERE lower(email) = lower(?1)").bind(s.email).first())
      throw new HTTPException(409, { message: "Ya existe un usuario con ese correo" });

    stmts.push(
      db
        .prepare(
          `INSERT INTO usuario (email, nombres, rol, ugel_id, institucion_id)
           VALUES (?1, ?2, ?3, ?4, COALESCE(?5, (SELECT id FROM institucion WHERE codigo_modular = ?6)))`,
        )
        .bind(s.email, s.nombres, rol, ugelId, institucionId, codigoNueva),
      db
        .prepare(
          `UPDATE solicitud_acceso SET estado = 'APROBADA', revisado_por = ?1, revisado_en = datetime('now'),
             usuario_id = (SELECT id FROM usuario WHERE lower(email) = lower(?2))
           WHERE id = ?3 AND estado = 'PENDIENTE'`,
        )
        .bind(yo.id, s.email, s.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: "APROBAR",
        entidad: "solicitud_acceso",
        entidadId: s.id,
        detalle: { rol, ugel_id: ugelId, institucion_id: institucionId, nueva_institucion: codigoNueva },
        ip: c.req.header("cf-connecting-ip"),
      }),
    );
    await db.batch(stmts); // atómico: si algo falla, no se aplica nada
    return c.json({ ok: true });
  })

  // Spec 01, HU-01.4
  .post("/:id/rechazar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargarPendiente(db, Number(c.req.param("id")), yo.rol, yo.ugel_id);
    const { comentario } = (await c.req.json().catch(() => ({}))) as { comentario?: string };
    const motivo = (comentario ?? "").trim();
    if (motivo.length < 5) return c.json({ error: "Indica el motivo del rechazo" }, 400);

    await db.batch([
      db
        .prepare(
          `UPDATE solicitud_acceso SET estado = 'RECHAZADA', revisado_por = ?1, revisado_en = datetime('now'), comentario_revision = ?2
           WHERE id = ?3 AND estado = 'PENDIENTE'`,
        )
        .bind(yo.id, motivo.slice(0, 500), s.id),
      auditar(db, { usuarioId: yo.id, accion: "RECHAZAR", entidad: "solicitud_acceso", entidadId: s.id, detalle: { motivo }, ip: c.req.header("cf-connecting-ip") }),
    ]);
    return c.json({ ok: true });
  });

async function cargarPendiente(db: D1Database, id: number, rol: Rol, ugelId: number | null) {
  const s = await db.prepare("SELECT * FROM solicitud_acceso WHERE id = ?1").bind(id).first<SolicitudAcceso>();
  if (!s) throw new HTTPException(404, { message: "Solicitud no encontrada" });
  if (rol === "UGEL" && s.ugel_id !== ugelId) throw new HTTPException(403, { message: "Fuera de tu UGEL" });
  if (s.estado !== "PENDIENTE") throw new HTTPException(409, { message: "La solicitud ya fue revisada" });
  return s;
}
