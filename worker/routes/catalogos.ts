import { Hono } from "hono";
import type { AppEnv } from "../env";

/** Catálogos para usuarios autenticados. */
export const catalogos = new Hono<AppEnv>().get("/instituciones", async (c) => {
  const ugel = Number(c.req.query("ugel_id")) || null;
  const { results } = await c.env.DB.prepare(
    "SELECT id, codigo_modular, nombre, nivel, distrito, ugel_id FROM institucion WHERE (?1 IS NULL OR ugel_id = ?1) ORDER BY nombre LIMIT 500",
  )
    .bind(ugel)
    .all();
  return c.json(results);
});
