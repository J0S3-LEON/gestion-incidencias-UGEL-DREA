import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Rol, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import { puedeGestionar, rolesAsignables, rolSinUgel } from "../lib/permisos";
import { LIMITE_EXPORTACION, leerMotivo } from "../lib/http";

const POR_PAGINA = 20;
const ROLES: Rol[] = ["ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR"];

const COLUMNAS = `u.id, u.email, u.nombres, u.rol, u.ugel_id, g.nombre AS ugel, u.institucion_id, i.nombre AS institucion,
  i.codigo_modular, u.activo, u.firebase_uid IS NOT NULL AS vinculado, u.creado_en`;

/** Filtros de la lista (spec 02, HU-02.1). El alcance UGEL se aplica siempre en el servidor. */
function filtros(yo: Usuario, q: (k: string) => string | undefined) {
  const texto = (q("q") ?? "").trim().toLowerCase();
  const rol = ROLES.includes(q("rol") as Rol) ? q("rol")! : null;
  const ugel = yo.rol === "UGEL" ? yo.ugel_id : Number(q("ugel_id")) || null;
  const activo = q("activo") === "0" ? 0 : q("activo") === "1" ? 1 : null;
  const sql = `FROM usuario u LEFT JOIN ugel g ON g.id = u.ugel_id LEFT JOIN institucion i ON i.id = u.institucion_id
    WHERE (?1 = '' OR lower(u.nombres) LIKE '%' || ?1 || '%' OR lower(u.email) LIKE '%' || ?1 || '%')
      AND (?2 IS NULL OR u.rol = ?2) AND (?3 IS NULL OR u.ugel_id = ?3) AND (?4 IS NULL OR u.activo = ?4)`;
  return { sql, params: [texto, rol, ugel, activo] as const };
}

export const adminUsuarios = new Hono<AppEnv>()
  .use("/*", requireRol("ADMIN", "DREA", "UGEL"))

  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const f = filtros(yo, (k) => c.req.query(k));
    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT ${COLUMNAS} ${f.sql} ORDER BY u.activo DESC, u.nombres LIMIT ?5 OFFSET ?6`,
      ).bind(...f.params, POR_PAGINA, (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(`SELECT COUNT(*) AS n ${f.sql}`).bind(...f.params),
    ]);
    const datos = (lista.results as Usuario[]).map((u) => ({
      ...u,
      gestionable: puedeGestionar(yo, u),
    }));
    return c.json({
      datos,
      total: (total.results[0] as { n: number }).n,
      pagina,
      por_pagina: POR_PAGINA,
    });
  })

  .get("/exportar", async (c) => {
    const yo = c.get("usuario")!;
    const f = filtros(yo, (k) => c.req.query(k));
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} ${f.sql} ORDER BY u.nombres LIMIT ?5`,
    )
      .bind(...f.params, LIMITE_EXPORTACION)
      .all();
    return c.json(results);
  })

  // HU-02.2
  .patch("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const otro = await cargarGestionable(db, Number(c.req.param("id")), yo);
    const body = (await c.req.json().catch(() => ({}))) as {
      rol?: Rol;
      ugel_id?: number | null;
      institucion_id?: number | null;
    };

    const rol = body.rol as Rol;
    if (!rolesAsignables(yo.rol).includes(rol))
      throw new HTTPException(403, { message: "No puedes asignar ese rol" });

    const ugelId = rolSinUgel(rol)
      ? null
      : Number(body.ugel_id ?? otro.ugel_id) || null;
    if (!rolSinUgel(rol) && !ugelId)
      return c.json({ error: "Ese rol necesita una UGEL" }, 400);
    if (yo.rol === "UGEL" && ugelId !== yo.ugel_id)
      throw new HTTPException(403, { message: "Fuera de tu UGEL" });
    if (
      ugelId &&
      !(await db
        .prepare("SELECT 1 FROM ugel WHERE id = ?1")
        .bind(ugelId)
        .first())
    )
      return c.json({ error: "UGEL no existe" }, 400);

    let institucionId: number | null = null;
    if (rol === "DIRECTOR") {
      const ie = await db
        .prepare("SELECT id FROM institucion WHERE id = ?1 AND ugel_id = ?2 AND activo = 1")
        .bind(Number(body.institucion_id ?? otro.institucion_id) || 0, ugelId)
        .first<{ id: number }>();
      if (!ie)
        return c.json(
          { error: "Un director necesita una institución activa de esa UGEL" },
          400,
        );
      institucionId = ie.id;
    }

    await db.batch([
      db
        .prepare(
          "UPDATE usuario SET rol = ?1, ugel_id = ?2, institucion_id = ?3 WHERE id = ?4",
        )
        .bind(rol, ugelId, institucionId, otro.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: "ACTUALIZAR",
        entidad: "usuario",
        entidadId: otro.id,
        detalle: {
          antes: {
            rol: otro.rol,
            ugel_id: otro.ugel_id,
            institucion_id: otro.institucion_id,
          },
          despues: { rol, ugel_id: ugelId, institucion_id: institucionId },
        },
        ip: c.req.header("cf-connecting-ip"),
      }),
    ]);
    return c.json({ ok: true });
  })

  // HU-02.3
  .post("/:id/desactivar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const otro = await cargarGestionable(db, Number(c.req.param("id")), yo);
    if (!otro.activo)
      throw new HTTPException(409, { message: "El usuario ya está inactivo" });
    const motivo = await leerMotivo(c.req);
    if (otro.rol === "ADMIN") {
      const admins = await db
        .prepare(
          "SELECT COUNT(*) AS n FROM usuario WHERE rol = 'ADMIN' AND activo = 1",
        )
        .first<{ n: number }>();
      if ((admins?.n ?? 0) <= 1)
        throw new HTTPException(409, {
          message: "No se puede desactivar al último administrador",
        });
    }
    await cambiarEstado(
      db,
      otro.id,
      0,
      yo.id,
      motivo,
      c.req.header("cf-connecting-ip"),
    );
    return c.json({ ok: true });
  })

  // HU-02.4
  .post("/:id/reactivar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const otro = await cargarGestionable(db, Number(c.req.param("id")), yo);
    if (otro.activo)
      throw new HTTPException(409, { message: "El usuario ya está activo" });
    const motivo = await leerMotivo(c.req);
    await cambiarEstado(
      db,
      otro.id,
      1,
      yo.id,
      motivo,
      c.req.header("cf-connecting-ip"),
    );
    return c.json({ ok: true });
  });

async function cargarGestionable(db: D1Database, id: number, yo: Usuario) {
  const otro = await db
    .prepare("SELECT * FROM usuario WHERE id = ?1")
    .bind(id)
    .first<Usuario>();
  if (!otro) throw new HTTPException(404, { message: "Usuario no encontrado" });
  if (otro.id === yo.id)
    throw new HTTPException(403, {
      message: "No puedes modificar tu propia cuenta",
    });
  if (!puedeGestionar(yo, otro))
    throw new HTTPException(403, { message: "Fuera de tu alcance" });
  return otro;
}

async function cambiarEstado(
  db: D1Database,
  id: number,
  activo: 0 | 1,
  yoId: number,
  motivo: string,
  ip?: string,
) {
  await db.batch([
    db.prepare("UPDATE usuario SET activo = ?1 WHERE id = ?2").bind(activo, id),
    auditar(db, {
      usuarioId: yoId,
      accion: activo ? "REACTIVAR" : "DESACTIVAR",
      entidad: "usuario",
      entidadId: id,
      detalle: { motivo },
      ip,
    }),
  ]);
}
