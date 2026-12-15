import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import { leerMotivo } from "../lib/http";
import { CACHE_SERVICIOS, aLista } from "../lib/servicios";
import {
  TIPOS_SERVICIO,
  validarServicio,
  type ServicioInput,
} from "../lib/validacion";

const ip = (c: Context<AppEnv>) => c.req.header("cf-connecting-ip");
const esDuplicado = (e: unknown) => String(e).includes("UNIQUE constraint");
const duplicado = () =>
  new HTTPException(409, { message: "Ya existe un servicio con ese nombre" });

const COLUMNAS = `s.id, s.nombre, s.descripcion, s.requisitos, s.plazo_dias, s.tipo, s.instancia, s.prioridad,
  s.area_id, a.nombre AS area, s.activo, s.actualizado_en`;

/** Valida el cuerpo y que el área exista y esté activa (spec 04, HU-04.2). */
async function leerServicio(c: Context<AppEnv>) {
  const v = validarServicio(await c.req.json().catch(() => ({})));
  if (!v.ok)
    return { error: c.json({ error: "Revisa los datos", campos: v.campos }, 400) };
  const area = await c.env.DB.prepare(
    "SELECT 1 FROM area WHERE id = ?1 AND activo = 1",
  )
    .bind(v.data.area_id)
    .first();
  if (!area)
    return {
      error: c.json(
        {
          error: "Revisa los datos",
          campos: { area_id: "El área no existe o está inactiva" },
        },
        400,
      ),
    };
  return { data: v.data };
}

const parametros = (d: ServicioInput) =>
  [
    d.nombre,
    d.descripcion,
    d.requisitos.length ? d.requisitos.join("\n") : null,
    d.plazo_dias,
    d.tipo,
    d.instancia,
    d.prioridad,
    d.area_id,
  ] as const;

/** Spec 04: administración del catálogo de servicios (ADMIN y DREA). */
export const adminServicios = new Hono<AppEnv>()
  .use("*", requireRol("ADMIN", "DREA"))

  // Lista completa (también la usa la exportación, HU-04.4). El catálogo es pequeño: sin paginar.
  .get("/", async (c) => {
    const texto = (c.req.query("q") ?? "").trim().toLowerCase();
    const tipo = (TIPOS_SERVICIO as readonly string[]).includes(
      c.req.query("tipo") ?? "",
    )
      ? c.req.query("tipo")!
      : null;
    const area = Number(c.req.query("area_id")) || null;
    const activo =
      c.req.query("activo") === "0" ? 0 : c.req.query("activo") === "1" ? 1 : null;
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} FROM servicio s LEFT JOIN area a ON a.id = s.area_id
       WHERE (?1 = '' OR lower(s.nombre) LIKE '%' || ?1 || '%' OR lower(coalesce(s.descripcion, '')) LIKE '%' || ?1 || '%')
         AND (?2 IS NULL OR s.tipo = ?2) AND (?3 IS NULL OR s.area_id = ?3) AND (?4 IS NULL OR s.activo = ?4)
       ORDER BY s.activo DESC, s.tipo, s.nombre LIMIT 500`,
    )
      .bind(texto, tipo, area, activo)
      .all<{ requisitos: string | null }>();
    return c.json(results.map((s) => ({ ...s, requisitos: aLista(s.requisitos) })));
  })

  .post("/", async (c) => {
    const r = await leerServicio(c);
    if (r.error) return r.error;
    const db = c.env.DB;
    const fila = await db
      .prepare(
        `INSERT INTO servicio (nombre, descripcion, requisitos, plazo_dias, tipo, instancia, prioridad, area_id, actualizado_en)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, datetime('now')) RETURNING id`,
      )
      .bind(...parametros(r.data))
      .first<{ id: number }>()
      .catch((e) => {
        throw esDuplicado(e) ? duplicado() : e;
      });
    await auditar(db, {
      usuarioId: c.get("usuario")!.id,
      accion: "CREAR",
      entidad: "servicio",
      entidadId: fila!.id,
      detalle: r.data,
      ip: ip(c),
    }).run();
    await c.env.CACHE.delete(CACHE_SERVICIOS);
    return c.json({ id: fila!.id }, 201);
  })

  .patch("/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const antes = await db
      .prepare(
        "SELECT nombre, descripcion, requisitos, plazo_dias, tipo, instancia, prioridad, area_id FROM servicio WHERE id = ?1",
      )
      .bind(id)
      .first<{ requisitos: string | null }>();
    if (!antes)
      throw new HTTPException(404, { message: "Servicio no encontrado" });
    const r = await leerServicio(c);
    if (r.error) return r.error;
    await db
      .batch([
        db
          .prepare(
            `UPDATE servicio SET nombre = ?1, descripcion = ?2, requisitos = ?3, plazo_dias = ?4, tipo = ?5,
               instancia = ?6, prioridad = ?7, area_id = ?8, actualizado_en = datetime('now') WHERE id = ?9`,
          )
          .bind(...parametros(r.data), id),
        auditar(db, {
          usuarioId: c.get("usuario")!.id,
          accion: "ACTUALIZAR",
          entidad: "servicio",
          entidadId: id,
          detalle: {
            antes: { ...antes, requisitos: aLista(antes.requisitos) },
            despues: r.data,
          },
          ip: ip(c),
        }),
      ])
      .catch((e) => {
        throw esDuplicado(e) ? duplicado() : e;
      });
    await c.env.CACHE.delete(CACHE_SERVICIOS);
    return c.json({ ok: true });
  })

  // HU-04.3
  .post("/:id/:accion{desactivar|reactivar}", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const activo = c.req.param("accion") === "reactivar" ? 1 : 0;
    const s = await db
      .prepare("SELECT activo FROM servicio WHERE id = ?1")
      .bind(id)
      .first<{ activo: number }>();
    if (!s) throw new HTTPException(404, { message: "Servicio no encontrado" });
    if (s.activo === activo)
      throw new HTTPException(409, {
        message: activo
          ? "El servicio ya está activo"
          : "El servicio ya está inactivo",
      });
    const motivo = await leerMotivo(c.req);
    await db.batch([
      db
        .prepare(
          "UPDATE servicio SET activo = ?1, actualizado_en = datetime('now') WHERE id = ?2",
        )
        .bind(activo, id),
      auditar(db, {
        usuarioId: c.get("usuario")!.id,
        accion: activo ? "REACTIVAR" : "DESACTIVAR",
        entidad: "servicio",
        entidadId: id,
        detalle: { motivo },
        ip: ip(c),
      }),
    ]);
    await c.env.CACHE.delete(CACHE_SERVICIOS);
    return c.json({ ok: true });
  });
