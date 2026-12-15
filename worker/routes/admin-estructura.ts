import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import { LIMITE_EXPORTACION, leerMotivo } from "../lib/http";
import {
  NIVELES,
  validarArea,
  validarInstitucion,
  validarUgel,
  type InstitucionInput,
} from "../lib/validacion";
import { CACHE_UGEL } from "./publico";

const POR_PAGINA = 20;
export const MAX_FILAS_IMPORTACION = 500;

const ip = (c: Context<AppEnv>) => c.req.header("cf-connecting-ip");
const cuerpo = (c: Context<AppEnv>) => c.req.json().catch(() => ({}));
const invalido = (c: Context<AppEnv>, campos: Record<string, string>) =>
  c.json({ error: "Revisa los datos", campos }, 400);

/** ¿Es un error de restricción UNIQUE de SQLite? */
const esDuplicado = (e: unknown) => String(e).includes("UNIQUE constraint");

// ---------------------------------------------------------------------------
// HU-03.1 UGEL (ADMIN y DREA)
// ---------------------------------------------------------------------------
const ugel = new Hono<AppEnv>()
  .use("*", requireRol("ADMIN", "DREA"))

  .get("/", async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT g.id, g.codigo, g.nombre, g.provincia,
         (SELECT COUNT(*) FROM institucion i WHERE i.ugel_id = g.id AND i.activo = 1) AS instituciones,
         (SELECT COUNT(*) FROM usuario u WHERE u.ugel_id = g.id AND u.activo = 1) AS usuarios
       FROM ugel g ORDER BY g.nombre`,
    ).all();
    return c.json(results);
  })

  .post("/", async (c) => {
    const v = validarUgel(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const db = c.env.DB;
    const fila = await db
      .prepare(
        "INSERT INTO ugel (codigo, nombre, provincia) VALUES (?1, ?2, ?3) RETURNING id",
      )
      .bind(v.data.codigo, v.data.nombre, v.data.provincia)
      .first<{ id: number }>()
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ese código de UGEL ya existe" });
        throw e;
      });
    await auditar(db, {
      usuarioId: c.get("usuario")!.id,
      accion: "CREAR",
      entidad: "ugel",
      entidadId: fila!.id,
      detalle: v.data,
      ip: ip(c),
    }).run();
    await c.env.CACHE.delete(CACHE_UGEL);
    return c.json({ id: fila!.id }, 201);
  })

  .patch("/:id", async (c) => {
    const v = validarUgel(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const antes = await db
      .prepare("SELECT codigo, nombre, provincia FROM ugel WHERE id = ?1")
      .bind(id)
      .first();
    if (!antes) throw new HTTPException(404, { message: "UGEL no encontrada" });
    await db
      .batch([
        db
          .prepare(
            "UPDATE ugel SET codigo = ?1, nombre = ?2, provincia = ?3 WHERE id = ?4",
          )
          .bind(v.data.codigo, v.data.nombre, v.data.provincia, id),
        auditar(db, {
          usuarioId: c.get("usuario")!.id,
          accion: "ACTUALIZAR",
          entidad: "ugel",
          entidadId: id,
          detalle: { antes, despues: v.data },
          ip: ip(c),
        }),
      ])
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ese código de UGEL ya existe" });
        throw e;
      });
    await c.env.CACHE.delete(CACHE_UGEL);
    return c.json({ ok: true });
  });

// ---------------------------------------------------------------------------
// HU-03.2 a HU-03.5 y HU-03.7 Instituciones (ADMIN, DREA y UGEL de su UGEL)
// ---------------------------------------------------------------------------
const COLUMNAS_IE = `i.id, i.codigo_modular, i.nombre, i.nivel, i.distrito, i.ugel_id, g.nombre AS ugel, g.codigo AS ugel_codigo,
  i.activo, (SELECT COUNT(*) FROM usuario u WHERE u.institucion_id = i.id AND u.activo = 1) AS usuarios`;

function filtrosIE(yo: Usuario, q: (k: string) => string | undefined) {
  const texto = (q("q") ?? "").trim().toLowerCase();
  const ugelId = yo.rol === "UGEL" ? yo.ugel_id : Number(q("ugel_id")) || null;
  const nivel = (NIVELES as readonly string[]).includes(q("nivel") ?? "")
    ? q("nivel")!
    : null;
  const activo = q("activo") === "0" ? 0 : q("activo") === "1" ? 1 : null;
  const sql = `FROM institucion i JOIN ugel g ON g.id = i.ugel_id
    WHERE (?1 = '' OR lower(i.nombre) LIKE '%' || ?1 || '%' OR i.codigo_modular LIKE ?1 || '%')
      AND (?2 IS NULL OR i.ugel_id = ?2) AND (?3 IS NULL OR i.nivel = ?3) AND (?4 IS NULL OR i.activo = ?4)`;
  return { sql, params: [texto, ugelId, nivel, activo] as const };
}

/** Un usuario UGEL solo actúa sobre su UGEL. */
function exigirAlcance(yo: Usuario, ugelId: number) {
  if (yo.rol === "UGEL" && ugelId !== yo.ugel_id)
    throw new HTTPException(403, { message: "Fuera de tu UGEL" });
}

async function existeUgel(db: D1Database, id: number) {
  return !!(await db.prepare("SELECT 1 FROM ugel WHERE id = ?1").bind(id).first());
}

interface InstitucionFila extends InstitucionInput {
  id: number;
  activo: number;
}

async function cargarIE(db: D1Database, id: number, yo: Usuario) {
  const ie = await db
    .prepare(
      "SELECT id, codigo_modular, nombre, nivel, distrito, ugel_id, activo FROM institucion WHERE id = ?1",
    )
    .bind(id)
    .first<InstitucionFila>();
  if (!ie) throw new HTTPException(404, { message: "Institución no encontrada" });
  exigirAlcance(yo, ie.ugel_id);
  return ie;
}

const instituciones = new Hono<AppEnv>()
  .use("*", requireRol("ADMIN", "DREA", "UGEL"))

  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const pagina = Math.max(1, Number(c.req.query("pagina")) || 1);
    const f = filtrosIE(yo, (k) => c.req.query(k));
    const [lista, total] = await c.env.DB.batch([
      c.env.DB.prepare(
        `SELECT ${COLUMNAS_IE} ${f.sql} ORDER BY i.activo DESC, i.nombre LIMIT ?5 OFFSET ?6`,
      ).bind(...f.params, POR_PAGINA, (pagina - 1) * POR_PAGINA),
      c.env.DB.prepare(`SELECT COUNT(*) AS n ${f.sql}`).bind(...f.params),
    ]);
    return c.json({
      datos: lista.results,
      total: (total.results[0] as { n: number }).n,
      pagina,
      por_pagina: POR_PAGINA,
    });
  })

  .get("/exportar", async (c) => {
    const f = filtrosIE(c.get("usuario")!, (k) => c.req.query(k));
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS_IE} ${f.sql} ORDER BY g.nombre, i.nombre LIMIT ?5`,
    )
      .bind(...f.params, LIMITE_EXPORTACION)
      .all();
    return c.json(results);
  })

  // HU-03.3 Crear
  .post("/", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const v = validarInstitucion(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const d = v.data;
    exigirAlcance(yo, d.ugel_id);
    if (!(await existeUgel(db, d.ugel_id)))
      return invalido(c, { ugel_id: "UGEL no existe" });
    const fila = await db
      .prepare(
        "INSERT INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id",
      )
      .bind(d.codigo_modular, d.nombre, d.nivel, d.distrito, d.ugel_id)
      .first<{ id: number }>()
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ese código modular ya existe" });
        throw e;
      });
    await auditar(db, {
      usuarioId: yo.id,
      accion: "CREAR",
      entidad: "institucion",
      entidadId: fila!.id,
      detalle: d,
      ip: ip(c),
    }).run();
    return c.json({ id: fila!.id }, 201);
  })

  // HU-03.5 Importar (antes de /:id para que no lo capture)
  .post("/importar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const body = (await cuerpo(c)) as { filas?: unknown; inicio?: unknown };
    if (!Array.isArray(body.filas) || body.filas.length === 0)
      return c.json({ error: "No hay filas para importar" }, 400);
    if (body.filas.length > MAX_FILAS_IMPORTACION)
      return c.json(
        { error: `Máximo ${MAX_FILAS_IMPORTACION} filas por envío` },
        400,
      );
    const inicio = Number(body.inicio) || 2; // fila 1 = encabezado
    const resultado = await importarInstituciones(
      db,
      yo,
      body.filas as Record<string, unknown>[],
      inicio,
    );
    await auditar(db, {
      usuarioId: yo.id,
      accion: "IMPORTAR",
      entidad: "institucion",
      entidadId: null,
      detalle: {
        creadas: resultado.creadas,
        actualizadas: resultado.actualizadas,
        errores: resultado.errores.length,
      },
      ip: ip(c),
    }).run();
    return c.json(resultado);
  })

  // HU-03.3 Editar
  .patch("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const ie = await cargarIE(db, Number(c.req.param("id")), yo);
    const v = validarInstitucion(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const d = v.data;
    exigirAlcance(yo, d.ugel_id);
    if (d.ugel_id !== ie.ugel_id) {
      if (!(await existeUgel(db, d.ugel_id)))
        return invalido(c, { ugel_id: "UGEL no existe" });
      const dependientes = await db
        .prepare(
          `SELECT (SELECT COUNT(*) FROM usuario WHERE institucion_id = ?1)
                + (SELECT COUNT(*) FROM solicitud WHERE institucion_id = ?1) AS n`,
        )
        .bind(ie.id)
        .first<{ n: number }>();
      if (dependientes!.n > 0)
        throw new HTTPException(409, {
          message:
            "No se puede cambiar de UGEL una institución con usuarios o solicitudes",
        });
    }
    const { id: _id, activo: _activo, ...antes } = ie;
    await db
      .batch([
        db
          .prepare(
            "UPDATE institucion SET codigo_modular = ?1, nombre = ?2, nivel = ?3, distrito = ?4, ugel_id = ?5 WHERE id = ?6",
          )
          .bind(d.codigo_modular, d.nombre, d.nivel, d.distrito, d.ugel_id, ie.id),
        auditar(db, {
          usuarioId: yo.id,
          accion: "ACTUALIZAR",
          entidad: "institucion",
          entidadId: ie.id,
          detalle: { antes, despues: d },
          ip: ip(c),
        }),
      ])
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ese código modular ya existe" });
        throw e;
      });
    return c.json({ ok: true });
  })

  // HU-03.4
  .post("/:id/desactivar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const ie = await cargarIE(db, Number(c.req.param("id")), yo);
    if (!ie.activo)
      throw new HTTPException(409, { message: "La institución ya está inactiva" });
    const motivo = await leerMotivo(c.req);
    const usuarios = await db
      .prepare(
        "SELECT COUNT(*) AS n FROM usuario WHERE institucion_id = ?1 AND activo = 1",
      )
      .bind(ie.id)
      .first<{ n: number }>();
    if (usuarios!.n > 0)
      throw new HTTPException(409, {
        message: `Tiene ${usuarios!.n} usuario(s) activo(s): reasígnalos o desactívalos primero`,
      });
    await cambiarEstadoIE(db, ie.id, 0, yo.id, motivo, ip(c));
    return c.json({ ok: true });
  })

  .post("/:id/reactivar", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const ie = await cargarIE(db, Number(c.req.param("id")), yo);
    if (ie.activo)
      throw new HTTPException(409, { message: "La institución ya está activa" });
    const motivo = await leerMotivo(c.req);
    await cambiarEstadoIE(db, ie.id, 1, yo.id, motivo, ip(c));
    return c.json({ ok: true });
  });

function cambiarEstadoIE(
  db: D1Database,
  id: number,
  activo: 0 | 1,
  yoId: number,
  motivo: string,
  ip?: string,
) {
  return db.batch([
    db.prepare("UPDATE institucion SET activo = ?1 WHERE id = ?2").bind(activo, id),
    auditar(db, {
      usuarioId: yoId,
      accion: activo ? "REACTIVAR" : "DESACTIVAR",
      entidad: "institucion",
      entidadId: id,
      detalle: { motivo },
      ip,
    }),
  ]);
}

/**
 * HU-03.5: valida cada fila y aplica todas las válidas en una sola sentencia
 * (INSERT ... SELECT FROM json_each ... ON CONFLICT DO UPDATE). Así un lote de
 * 500 filas cuesta 3 consultas a D1 y no 500, y entra en el límite por invocación.
 */
export async function importarInstituciones(
  db: D1Database,
  yo: Usuario,
  filas: Record<string, unknown>[],
  inicio: number,
) {
  const errores: { fila: number; error: string }[] = [];
  const ugels = new Map(
    (
      await db.prepare("SELECT id, codigo FROM ugel").all<{ id: number; codigo: string }>()
    ).results.map((g) => [g.codigo.toUpperCase(), g.id]),
  );

  const validas: { fila: number; d: InstitucionInput }[] = [];
  const vistos = new Set<string>();
  filas.forEach((f, i) => {
    const fila = inicio + i;
    const codigoUgel = String(f?.ugel ?? "").trim().toUpperCase();
    let ugelId: number | undefined;
    if (codigoUgel) {
      ugelId = ugels.get(codigoUgel);
      if (!ugelId)
        return errores.push({ fila, error: `UGEL "${codigoUgel}" no existe` });
    } else if (yo.rol === "UGEL") ugelId = yo.ugel_id!;
    else return errores.push({ fila, error: "Falta la UGEL" });
    if (yo.rol === "UGEL" && ugelId !== yo.ugel_id)
      return errores.push({ fila, error: "La UGEL no es la tuya" });

    const v = validarInstitucion({ ...f, ugel_id: ugelId });
    if (!v.ok)
      return errores.push({ fila, error: Object.values(v.campos).join("; ") });
    if (vistos.has(v.data.codigo_modular))
      return errores.push({ fila, error: "Código modular repetido en el archivo" });
    vistos.add(v.data.codigo_modular);
    validas.push({ fila, d: v.data });
  });

  const existentes = new Map<string, number>();
  if (validas.length) {
    const { results } = await db
      .prepare(
        "SELECT codigo_modular, ugel_id FROM institucion WHERE codigo_modular IN (SELECT value FROM json_each(?1))",
      )
      .bind(JSON.stringify(validas.map((v) => v.d.codigo_modular)))
      .all<{ codigo_modular: string; ugel_id: number }>();
    results.forEach((r) => existentes.set(r.codigo_modular, r.ugel_id));
  }

  let creadas = 0;
  let actualizadas = 0;
  const aplicar: InstitucionInput[] = [];
  for (const { fila, d } of validas) {
    const ugelActual = existentes.get(d.codigo_modular);
    if (ugelActual !== undefined && ugelActual !== d.ugel_id) {
      errores.push({ fila, error: "La institución ya existe en otra UGEL" });
      continue;
    }
    if (ugelActual === undefined) creadas++;
    else actualizadas++;
    aplicar.push(d);
  }

  if (aplicar.length)
    await db
      .prepare(
        `INSERT INTO institucion (codigo_modular, nombre, nivel, distrito, ugel_id)
         SELECT json_extract(value, '$.codigo_modular'), json_extract(value, '$.nombre'), json_extract(value, '$.nivel'),
                json_extract(value, '$.distrito'), json_extract(value, '$.ugel_id')
         FROM json_each(?1) WHERE true
         ON CONFLICT(codigo_modular) DO UPDATE SET nombre = excluded.nombre, nivel = excluded.nivel, distrito = excluded.distrito
         WHERE institucion.ugel_id = excluded.ugel_id`,
      )
      .bind(JSON.stringify(aplicar))
      .run();

  errores.sort((a, b) => a.fila - b.fila);
  return { creadas, actualizadas, errores };
}

// ---------------------------------------------------------------------------
// HU-03.6 Áreas (ADMIN y DREA)
// ---------------------------------------------------------------------------
const areas = new Hono<AppEnv>()
  .use("*", requireRol("ADMIN", "DREA"))

  .get("/", async (c) => {
    const { results } = await c.env.DB.prepare(
      "SELECT id, nombre, activo FROM area ORDER BY activo DESC, nombre",
    ).all();
    return c.json(results);
  })

  .post("/", async (c) => {
    const v = validarArea(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const db = c.env.DB;
    const fila = await db
      .prepare("INSERT INTO area (nombre) VALUES (?1) RETURNING id")
      .bind(v.data.nombre)
      .first<{ id: number }>()
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ya existe un área con ese nombre" });
        throw e;
      });
    await auditar(db, {
      usuarioId: c.get("usuario")!.id,
      accion: "CREAR",
      entidad: "area",
      entidadId: fila!.id,
      detalle: v.data,
      ip: ip(c),
    }).run();
    return c.json({ id: fila!.id }, 201);
  })

  .patch("/:id", async (c) => {
    const v = validarArea(await cuerpo(c));
    if (!v.ok) return invalido(c, v.campos);
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const antes = await db
      .prepare("SELECT nombre FROM area WHERE id = ?1")
      .bind(id)
      .first<{ nombre: string }>();
    if (!antes) throw new HTTPException(404, { message: "Área no encontrada" });
    await db
      .batch([
        db.prepare("UPDATE area SET nombre = ?1 WHERE id = ?2").bind(v.data.nombre, id),
        auditar(db, {
          usuarioId: c.get("usuario")!.id,
          accion: "ACTUALIZAR",
          entidad: "area",
          entidadId: id,
          detalle: { antes, despues: v.data },
          ip: ip(c),
        }),
      ])
      .catch((e) => {
        if (esDuplicado(e))
          throw new HTTPException(409, { message: "Ya existe un área con ese nombre" });
        throw e;
      });
    return c.json({ ok: true });
  })

  .post("/:id/:accion{desactivar|reactivar}", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const activo = c.req.param("accion") === "reactivar" ? 1 : 0;
    const area = await db
      .prepare("SELECT activo FROM area WHERE id = ?1")
      .bind(id)
      .first<{ activo: number }>();
    if (!area) throw new HTTPException(404, { message: "Área no encontrada" });
    if (area.activo === activo)
      throw new HTTPException(409, {
        message: activo ? "El área ya está activa" : "El área ya está inactiva",
      });
    await db.batch([
      db.prepare("UPDATE area SET activo = ?1 WHERE id = ?2").bind(activo, id),
      auditar(db, {
        usuarioId: c.get("usuario")!.id,
        accion: activo ? "REACTIVAR" : "DESACTIVAR",
        entidad: "area",
        entidadId: id,
        ip: ip(c),
      }),
    ]);
    return c.json({ ok: true });
  });

export const adminEstructura = new Hono<AppEnv>()
  .route("/ugel", ugel)
  .route("/instituciones", instituciones)
  .route("/areas", areas);
