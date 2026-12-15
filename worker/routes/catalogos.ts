import { Hono } from "hono";
import type { AppEnv } from "../env";

/** Catálogos para usuarios autenticados: solo registros activos (spec 03, HU-03.4 y HU-03.6). */
export const catalogos = new Hono<AppEnv>()
  .get("/instituciones", async (c) => {
    const ugel = Number(c.req.query("ugel_id")) || null;
    const q = (c.req.query("q") ?? "").trim().toLowerCase();
    const { results } = await c.env.DB.prepare(
      `SELECT id, codigo_modular, nombre, nivel, distrito, ugel_id FROM institucion
       WHERE activo = 1 AND (?1 IS NULL OR ugel_id = ?1)
         AND (?2 = '' OR lower(nombre) LIKE '%' || ?2 || '%' OR codigo_modular LIKE ?2 || '%')
       ORDER BY nombre LIMIT 500`,
    )
      .bind(ugel, q)
      .all();
    return c.json(results);
  })
  .get("/areas", async (c) => {
    const { results } = await c.env.DB.prepare(
      "SELECT id, nombre FROM area WHERE activo = 1 ORDER BY nombre",
    ).all();
    return c.json(results);
  });
