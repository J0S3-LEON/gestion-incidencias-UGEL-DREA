import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Rol, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import {
  rolConInstitucion,
  rolesAsignables,
  rolSinUgel,
} from "../lib/permisos";
import { LIMITE_EXPORTACION, leerMotivo } from "../lib/http";
import { NIVELES, type Nivel } from "../lib/validacion";

const POR_PAGINA = 20;
const ESTADOS = ["PENDIENTE", "APROBADA", "RECHAZADA", "ANULADA"];

interface SolicitudAcceso {
  id: number;
  email: string;
  nombres: string;
  ugel_id: number;
  codigo_modular: string | null;
  nombre_institucion: string | null;
  estado: string;
  usuario_id: number | null;
}

const COLUMNAS = `s.id, s.codigo, s.nombres, s.dni, s.email, s.celular, s.cargo, s.ugel_id, u.nombre AS ugel,
  s.codigo_modular, s.nombre_institucion, s.motivo, s.estado, s.comentario_revision, s.creado_en, s.revisado_en,
  r.nombres AS revisado_por`;
const FROM = `FROM solicitud_acceso s JOIN ugel u ON u.id = s.ugel_id LEFT JOIN usuario r ON r.id = s.revisado_por
  WHERE (?1 = 'TODOS' OR s.estado = ?1) AND (?2 IS NULL OR s.ugel_id = ?2)`;

const ip = (c: { req: { header: (k: string) => string | undefined } }) =>
  c.req.header("cf-connecting-ip");

export const adminAcceso = new Hono<AppEnv>()
  .use("/*", requireRol("ADMIN", "DREA", "UGEL"))

  // HU-01.2
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const estado = ESTADOS.includes(c.req.query("estado") ?? "")
      ? c.req.query("estado")!
      : "PENDIENTE";
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const filtroUgel = yo.rol === "UGEL" ? yo.ugel_id : null;

    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT ${COLUMNAS} ${FROM} ORDER BY s.creado_en DESC, s.id DESC LIMIT ?3 OFFSET ?4`,
      ).bind(estado, filtroUgel, POR_PAGINA, (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(`SELECT COUNT(*) AS n ${FROM}`).bind(estado, filtroUgel),
    ]);
    return c.json({
      datos: lista.results,
      total: (total.results[0] as { n: number }).n,
      pagina,
      por_pagina: POR_PAGINA,
    });
  })

  // HU-01.10
  .get("/exportar", async (c) => {
    const yo = c.get("usuario")!;
    const q = c.req.query("estado") ?? "TODOS";
    const estado = q === "TODOS" || ESTADOS.includes(q) ? q : "TODOS";
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} ${FROM} ORDER BY s.creado_en DESC LIMIT ?3`,
    )
      .bind(estado, yo.rol === "UGEL" ? yo.ugel_id : null, LIMITE_EXPORTACION)
      .all();
    return c.json(results);
  })

  // HU-01.9
  .get("/:id/historial", async (c) => {
    const yo = c.get("usuario")!;
    const s = await cargar(c.env.DB, Number(c.req.param("id")), yo);
    const { results } = await c.env.DB.prepare(
      `SELECT a.accion, a.detalle, a.creado_en, u.nombres AS usuario
       FROM auditoria a LEFT JOIN usuario u ON u.id = a.usuario_id
       WHERE a.entidad = 'solicitud_acceso' AND a.entidad_id = ?1 ORDER BY a.id`,
    )
      .bind(s.id)
      .all<{
        accion: string;
        detalle: string | null;
        creado_en: string;
        usuario: string | null;
      }>();
    return c.json(
      results.map((r) => ({
        ...r,
        detalle: r.detalle ? JSON.parse(r.detalle) : null,
      })),
    );
  })

  // HU-01.3
  .post("/:id/aprobar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargar(db, Number(c.req.param("id")), yo, "PENDIENTE");
    const body = (await c.req.json().catch(() => ({}))) as {
      rol?: Rol;
      ugel_id?: number | null;
      institucion_id?: number | null;
      nueva_institucion?: { nivel?: string; distrito?: string } | null;
    };

    const rol = body.rol as Rol;
    if (!rolesAsignables(yo.rol).includes(rol))
      throw new HTTPException(403, { message: "No puedes asignar ese rol" });

    const ugelId = rolSinUgel(rol) ? null : Number(body.ugel_id ?? s.ugel_id);
    if (yo.rol === "UGEL" && ugelId !== yo.ugel_id)
      throw new HTTPException(403, { message: "Fuera de tu UGEL" });
    if (
      ugelId !== null &&
      !(await db
        .prepare("SELECT 1 FROM ugel WHERE id = ?1")
        .bind(ugelId)
        .first())
    )
      return c.json({ error: "UGEL no existe" }, 400);

    const stmts: D1PreparedStatement[] = [];
    let institucionId: number | null = null;
    let codigoNueva: string | null = null;

    if (rolConInstitucion(rol)) {
      if (body.institucion_id) {
        const ie = await db
          .prepare("SELECT id, ugel_id, activo FROM institucion WHERE id = ?1")
          .bind(body.institucion_id)
          .first<{ id: number; ugel_id: number; activo: number }>();
        if (!ie || ie.ugel_id !== ugelId)
          return c.json(
            { error: "La institución no pertenece a esa UGEL" },
            400,
          );
        if (!ie.activo)
          return c.json({ error: "La institución está inactiva" }, 400);
        institucionId = ie.id;
      } else if (body.nueva_institucion) {
        const { nivel = "", distrito = "" } = body.nueva_institucion;
        if (!s.codigo_modular || !s.nombre_institucion)
          return c.json(
            { error: "La solicitud no trae datos de institución" },
            400,
          );
        if (!NIVELES.includes(nivel as Nivel) || distrito.trim().length < 3)
          return c.json({ error: "Indica nivel y distrito" }, 400);
        const ya = await db
          .prepare("SELECT id FROM institucion WHERE codigo_modular = ?1")
          .bind(s.codigo_modular)
          .first();
        if (ya)
          return c.json(
            { error: "Ese código modular ya existe; selecciónalo de la lista" },
            409,
          );
        stmts.push(
          db
            .prepare(
              "INSERT INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id) VALUES (?1, ?2, ?3, ?4, ?5)",
            )
            .bind(
              s.codigo_modular,
              s.nombre_institucion,
              nivel,
              distrito.trim(),
              ugelId,
            ),
        );
        codigoNueva = s.codigo_modular;
      } else {
        return c.json(
          { error: "Ese rol necesita una institución" },
          400,
        );
      }
    }

    const existente = await db
      .prepare("SELECT id, activo FROM usuario WHERE lower(email) = lower(?1)")
      .bind(s.email)
      .first<{ id: number; activo: number }>();
    if (existente?.activo)
      throw new HTTPException(409, {
        message: "Ya existe un usuario activo con ese correo",
      });

    // Si hubo una aprobación revertida (usuario inactivo), se reactiva ese mismo usuario (HU-01.8).
    stmts.push(
      db
        .prepare(
          `INSERT INTO usuario (email, nombres, rol, ugel_id, institucion_id)
           VALUES (?1, ?2, ?3, ?4, COALESCE(?5, (SELECT id FROM institucion WHERE codigo_modular = ?6)))
           ON CONFLICT(email) DO UPDATE SET nombres = excluded.nombres, rol = excluded.rol, ugel_id = excluded.ugel_id,
             institucion_id = excluded.institucion_id, activo = 1
           WHERE usuario.activo = 0`,
        )
        .bind(s.email, s.nombres, rol, ugelId, institucionId, codigoNueva),
      db
        .prepare(
          `UPDATE solicitud_acceso SET estado = 'APROBADA', revisado_por = ?1, revisado_en = datetime('now'), comentario_revision = NULL,
             usuario_id = (SELECT id FROM usuario WHERE lower(email) = lower(?2))
           WHERE id = ?3 AND estado = 'PENDIENTE'`,
        )
        .bind(yo.id, s.email, s.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: "APROBAR",
        entidad: "solicitud_acceso",
        entidadId: s.id,
        detalle: {
          rol,
          ugel_id: ugelId,
          institucion_id: institucionId,
          nueva_institucion: codigoNueva,
        },
        ip: ip(c),
      }),
    );
    await db.batch(stmts); // atómico
    return c.json({ ok: true });
  })

  // HU-01.4
  .post("/:id/rechazar", async (c) => {
    const yo = c.get("usuario")!;
    const s = await cargar(
      c.env.DB,
      Number(c.req.param("id")),
      yo,
      "PENDIENTE",
    );
    const motivo = await leerMotivo(c.req, "comentario");
    await cerrar(c.env.DB, s.id, yo.id, "RECHAZADA", "RECHAZAR", motivo, ip(c));
    return c.json({ ok: true });
  })

  // HU-01.6
  .post("/:id/anular", async (c) => {
    const yo = c.get("usuario")!;
    const s = await cargar(
      c.env.DB,
      Number(c.req.param("id")),
      yo,
      "PENDIENTE",
    );
    const motivo = await leerMotivo(c.req);
    await cerrar(c.env.DB, s.id, yo.id, "ANULADA", "ANULAR", motivo, ip(c));
    return c.json({ ok: true });
  })

  // HU-01.7 y HU-01.8: vuelve a PENDIENTE una solicitud RECHAZADA, ANULADA o APROBADA.
  .post("/:id/reabrir", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await cargar(db, Number(c.req.param("id")), yo);
    if (s.estado === "PENDIENTE")
      throw new HTTPException(409, {
        message: "La solicitud ya está pendiente",
      });
    const motivo = await leerMotivo(c.req);

    const otraPendiente = await db
      .prepare(
        "SELECT 1 FROM solicitud_acceso WHERE lower(email) = lower(?1) AND estado = 'PENDIENTE' AND id <> ?2",
      )
      .bind(s.email, s.id)
      .first();
    if (otraPendiente)
      throw new HTTPException(409, {
        message: "Ese correo ya tiene otra solicitud pendiente",
      });

    const stmts: D1PreparedStatement[] = [];
    let accion = "REACTIVAR";
    if (s.estado === "APROBADA") {
      accion = "REVERTIR_APROBACION";
      if (s.usuario_id === yo.id)
        throw new HTTPException(403, {
          message: "No puedes revertir tu propia aprobación",
        });
      const u = s.usuario_id
        ? await db
            .prepare("SELECT id, rol FROM usuario WHERE id = ?1")
            .bind(s.usuario_id)
            .first<{ id: number; rol: Rol }>()
        : null;
      if (u && !rolesAsignables(yo.rol).includes(u.rol))
        throw new HTTPException(403, {
          message: "No puedes revertir la aprobación de ese rol",
        });
      if (u)
        stmts.push(
          db.prepare("UPDATE usuario SET activo = 0 WHERE id = ?1").bind(u.id),
        );
    } else {
      const activo = await db
        .prepare(
          "SELECT 1 FROM usuario WHERE lower(email) = lower(?1) AND activo = 1",
        )
        .bind(s.email)
        .first();
      if (activo)
        throw new HTTPException(409, {
          message: "Ese correo ya tiene un usuario activo",
        });
    }

    stmts.push(
      db
        .prepare(
          `UPDATE solicitud_acceso SET estado = 'PENDIENTE', revisado_por = NULL, revisado_en = NULL, comentario_revision = NULL
           WHERE id = ?1 AND estado = ?2`,
        )
        .bind(s.id, s.estado),
      auditar(db, {
        usuarioId: yo.id,
        accion,
        entidad: "solicitud_acceso",
        entidadId: s.id,
        detalle: {
          motivo,
          estado_anterior: s.estado,
          usuario_desactivado:
            accion === "REVERTIR_APROBACION" ? s.usuario_id : undefined,
        },
        ip: ip(c),
      }),
    );
    await db.batch(stmts);
    return c.json({ ok: true });
  });

/** Carga una solicitud dentro del alcance del revisor; opcionalmente exige un estado. */
async function cargar(
  db: D1Database,
  id: number,
  yo: Usuario,
  estado?: string,
) {
  const s = await db
    .prepare("SELECT * FROM solicitud_acceso WHERE id = ?1")
    .bind(id)
    .first<SolicitudAcceso>();
  if (!s) throw new HTTPException(404, { message: "Solicitud no encontrada" });
  if (yo.rol === "UGEL" && s.ugel_id !== yo.ugel_id)
    throw new HTTPException(403, { message: "Fuera de tu UGEL" });
  if (estado && s.estado !== estado)
    throw new HTTPException(409, { message: "La solicitud ya fue revisada" });
  return s;
}

async function cerrar(
  db: D1Database,
  id: number,
  yoId: number,
  estado: string,
  accion: string,
  motivo: string,
  ipCliente?: string,
) {
  await db.batch([
    db
      .prepare(
        `UPDATE solicitud_acceso SET estado = ?1, revisado_por = ?2, revisado_en = datetime('now'), comentario_revision = ?3
         WHERE id = ?4 AND estado = 'PENDIENTE'`,
      )
      .bind(estado, yoId, motivo, id),
    auditar(db, {
      usuarioId: yoId,
      accion,
      entidad: "solicitud_acceso",
      entidadId: id,
      detalle: { motivo },
      ip: ipCliente,
    }),
  ]);
}
