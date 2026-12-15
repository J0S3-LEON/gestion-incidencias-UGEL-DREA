import { Hono } from "hono";
import type { AppEnv } from "../env";
import { validarSolicitudAcceso } from "../lib/validacion";
import { auditar } from "../lib/auditoria";
import { catalogoServicios } from "../lib/servicios";

export const CACHE_UGEL = "publico:ugel:v1";

export const publico = new Hono<AppEnv>()
  // Lista de UGEL para el formulario. Cambia muy poco: caché en KV (1 h) y en el navegador/CDN (5 min).
  .get("/ugel", async (c) => {
    let datos = await c.env.CACHE.get(CACHE_UGEL, "json");
    if (!datos) {
      const { results } = await c.env.DB.prepare(
        "SELECT id, nombre, provincia FROM ugel ORDER BY nombre",
      ).all();
      datos = results;
      await c.env.CACHE.put(CACHE_UGEL, JSON.stringify(datos), {
        expirationTtl: 3600,
      });
    }
    c.header("Cache-Control", "public, max-age=300");
    return c.json(datos);
  })

  // Spec 04, HU-04.1: catálogo público de servicios (KV 1 h, navegador/CDN 5 min).
  .get("/servicios", async (c) => {
    c.header("Cache-Control", "public, max-age=300");
    return c.json(await catalogoServicios(c.env));
  })

  // Spec 01, HU-01.1
  .post("/solicitudes-acceso", async (c) => {
    const ip = c.req.header("cf-connecting-ip") ?? "local";
    const { success } = await c.env.RL_PUBLICO.limit({ key: ip });
    if (!success)
      return c.json(
        { error: "Demasiadas solicitudes. Intenta en un minuto." },
        429,
      );

    const v = validarSolicitudAcceso(await c.req.json().catch(() => null));
    if (!v.ok)
      return c.json(
        { error: "Revisa los datos del formulario", campos: v.campos },
        400,
      );
    const d = v.data;
    const db = c.env.DB;

    const ugel = await db
      .prepare("SELECT id FROM ugel WHERE id = ?1")
      .bind(d.ugel_id)
      .first();
    if (!ugel)
      return c.json(
        {
          error: "Revisa los datos del formulario",
          campos: { ugel_id: "UGEL no existe" },
        },
        400,
      );

    const existente = await db
      .prepare(
        `SELECT 'usuario' AS tipo FROM usuario WHERE lower(email) = ?1 AND activo = 1
         UNION ALL SELECT 'pendiente' FROM solicitud_acceso WHERE lower(email) = ?1 AND estado = 'PENDIENTE' LIMIT 1`,
      )
      .bind(d.email)
      .first<{ tipo: string }>();
    if (existente?.tipo === "usuario")
      return c.json(
        { error: "Este correo ya tiene una cuenta. Ingresa desde el login." },
        409,
      );
    if (existente?.tipo === "pendiente")
      return c.json(
        { error: "Ya tienes una solicitud pendiente de revisión." },
        409,
      );

    const temporal = `TMP-${crypto.randomUUID()}`;
    const fila = await db
      .prepare(
        `INSERT INTO solicitud_acceso (codigo, nombres, dni, email, celular, cargo, ugel_id, codigo_modular, nombre_institucion, motivo, ip)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) RETURNING id`,
      )
      .bind(
        temporal,
        d.nombres,
        d.dni,
        d.email,
        d.celular,
        d.cargo,
        d.ugel_id,
        d.codigo_modular,
        d.nombre_institucion,
        d.motivo,
        ip,
      )
      .first<{ id: number }>()
      .catch(() => null);
    if (!fila)
      return c.json(
        { error: "Ya tienes una solicitud pendiente de revisión." },
        409,
      );

    const codigo = `ACC-${new Date().getUTCFullYear()}-${String(fila.id).padStart(6, "0")}`;
    await db.batch([
      db
        .prepare("UPDATE solicitud_acceso SET codigo = ?1 WHERE id = ?2")
        .bind(codigo, fila.id),
      auditar(db, {
        usuarioId: null,
        accion: "CREAR",
        entidad: "solicitud_acceso",
        entidadId: fila.id,
        ip,
      }),
    ]);
    return c.json({ codigo }, 201);
  });
