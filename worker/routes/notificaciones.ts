import { Hono } from "hono";
import type { AppEnv } from "../env";

/** Bandeja de notificaciones del usuario (spec 06, HU-06.2). Cada uno ve solo las suyas. */
export const notificaciones = new Hono<AppEnv>()
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const [lista, contador] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT id, mensaje, enlace, leida, solicitud_id, tipo, creado_en FROM notificacion
         WHERE usuario_id = ? ORDER BY creado_en DESC, id DESC LIMIT 30`,
      ).bind(yo.id),
      c.env.DB.prepare(
        "SELECT COUNT(*) AS n FROM notificacion WHERE usuario_id = ? AND leida = 0",
      ).bind(yo.id),
    ]);
    return c.json({
      datos: lista.results,
      no_leidas: (contador.results[0] as { n: number }).n,
    });
  })
  .get("/contador", async (c) => {
    const fila = await c.env.DB.prepare(
      "SELECT COUNT(*) AS n FROM notificacion WHERE usuario_id = ? AND leida = 0",
    )
      .bind(c.get("usuario")!.id)
      .first<{ n: number }>();
    return c.json({ no_leidas: fila?.n ?? 0 });
  })
  .post("/leer-todas", async (c) => {
    const r = await c.env.DB.prepare(
      "UPDATE notificacion SET leida = 1 WHERE usuario_id = ? AND leida = 0",
    )
      .bind(c.get("usuario")!.id)
      .run();
    return c.json({ ok: true, marcadas: r.meta.changes });
  })
  .post("/:id/leer", async (c) => {
    const r = await c.env.DB.prepare(
      "UPDATE notificacion SET leida = 1 WHERE id = ? AND usuario_id = ?",
    )
      .bind(Number(c.req.param("id")) || 0, c.get("usuario")!.id)
      .run();
    if (!r.meta.changes)
      return c.json({ error: "Notificación no encontrada" }, 404);
    return c.json({ ok: true });
  });
