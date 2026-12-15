import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Usuario } from "../env";
import { requireRol } from "../lib/auth";
import { auditar } from "../lib/auditoria";
import {
  FINALES,
  esGestor,
  esResponsable,
  esSolicitante,
  puedeVer,
  type SolicitudFlujo,
} from "../lib/flujo";
import { notificacionesDe } from "../lib/notificaciones";
import { puedeGestionarActividad, puedeVerActividad } from "./actividades";

/** Evidencias en R2 (spec 08). */

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_POR_ENTIDAD = 20;

/** Formatos admitidos: tipo MIME y firma de los primeros bytes. */
const FORMATOS: Record<
  string,
  { mime: string; firma: (b: Uint8Array) => boolean; enLinea: boolean }
> = {
  pdf: {
    mime: "application/pdf",
    firma: (b) => ascii(b, 0, 4) === "%PDF",
    enLinea: true,
  },
  jpg: {
    mime: "image/jpeg",
    firma: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    enLinea: true,
  },
  jpeg: {
    mime: "image/jpeg",
    firma: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    enLinea: true,
  },
  png: {
    mime: "image/png",
    firma: (b) => b[0] === 0x89 && ascii(b, 1, 3) === "PNG",
    enLinea: true,
  },
  webp: {
    mime: "image/webp",
    firma: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP",
    enLinea: true,
  },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    firma: (b) => ascii(b, 0, 4) === "PK\x03\x04",
    enLinea: false,
  },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    firma: (b) => ascii(b, 0, 4) === "PK\x03\x04",
    enLinea: false,
  },
};
const ascii = (b: Uint8Array, desde: number, n: number) =>
  String.fromCharCode(...b.subarray(desde, desde + n));

export function detectarFormato(nombre: string, cabecera: Uint8Array) {
  const ext = nombre.toLowerCase().split(".").pop() ?? "";
  const f = FORMATOS[ext];
  if (!f)
    return {
      error: "Formato no admitido. Usa PDF, JPG, PNG, WEBP, DOCX o XLSX.",
    } as const;
  if (!f.firma(cabecera))
    return {
      error: `El contenido del archivo no corresponde a un .${ext}`,
    } as const;
  return { ext: ext === "jpeg" ? "jpg" : ext, ...f } as const;
}

type Entidad =
  | {
      tipo: "solicitud";
      id: number;
      s: SolicitudFlujo & { id: number; codigo: string; asunto: string };
    }
  | {
      tipo: "actividad";
      id: number;
      a: Parameters<typeof puedeGestionarActividad>[1];
    };

/** Carga la solicitud o actividad, comprueba que se vea (si no, 404) y dice si se puede modificar. */
async function cargarEntidad(
  db: D1Database,
  yo: Usuario,
  ref: { solicitud_id?: unknown; actividad_id?: unknown },
): Promise<{ entidad: Entidad; puedeSubir: boolean; gestiona: boolean }> {
  const sid = Number(ref.solicitud_id) || 0;
  const aid = Number(ref.actividad_id) || 0;
  if ((sid ? 1 : 0) + (aid ? 1 : 0) !== 1)
    throw new HTTPException(400, {
      message: "Indica una solicitud o una actividad",
    });
  if (sid) {
    const s = await db
      .prepare(
        `SELECT id, codigo, asunto, estado, instancia, ugel_id, institucion_id, solicitante_id, responsable_id
         FROM solicitud WHERE id = ?`,
      )
      .bind(sid)
      .first<SolicitudFlujo & { id: number; codigo: string; asunto: string }>();
    if (!s || !puedeVer(yo, s))
      throw new HTTPException(404, { message: "Solicitud no encontrada" });
    const parte =
      esSolicitante(yo, s) || esResponsable(yo, s) || esGestor(yo, s);
    const abierta = !FINALES.includes(s.estado);
    return {
      entidad: { tipo: "solicitud", id: sid, s },
      puedeSubir: parte && abierta,
      gestiona: esGestor(yo, s) && abierta,
    };
  }
  const a = await db
    .prepare(
      "SELECT id, tipo, titulo, estado, ugel_id, institucion_id, responsable_id, fecha_programada FROM actividad WHERE id = ?",
    )
    .bind(aid)
    .first<Parameters<typeof puedeGestionarActividad>[1]>();
  if (!a || !puedeVerActividad(yo, a))
    throw new HTTPException(404, { message: "Actividad no encontrada" });
  const ok = puedeGestionarActividad(yo, a) && a.estado !== "CANCELADA";
  return {
    entidad: { tipo: "actividad", id: aid, a },
    puedeSubir: ok,
    gestiona: ok,
  };
}

const COLUMNAS = `e.id, e.nombre, e.mime, e.bytes, e.descripcion, e.solicitud_id, e.actividad_id, e.subido_por,
  u.nombres AS subido_por_nombre, e.creado_en`;

export const evidencias = new Hono<AppEnv>()
  .use(
    "*",
    requireRol("ADMIN", "DREA", "UGEL", "ESPECIALISTA", "DIRECTOR", "DOCENTE"),
  )

  // HU-08.2
  .get("/", async (c) => {
    const yo = c.get("usuario")!;
    const { entidad, puedeSubir, gestiona } = await cargarEntidad(
      c.env.DB,
      yo,
      {
        solicitud_id: c.req.query("solicitud_id"),
        actividad_id: c.req.query("actividad_id"),
      },
    );
    const col = entidad.tipo === "solicitud" ? "solicitud_id" : "actividad_id";
    const { results } = await c.env.DB.prepare(
      `SELECT ${COLUMNAS} FROM evidencia e JOIN usuario u ON u.id = e.subido_por
       WHERE e.${col} = ? ORDER BY e.id`,
    )
      .bind(entidad.id)
      .all<{ subido_por: number }>();
    return c.json({
      datos: results.map((e) => ({
        ...e,
        puede_eliminar: puedeSubir && (gestiona || e.subido_por === yo.id),
      })),
      puede_subir: puedeSubir,
      max_bytes: MAX_BYTES,
      max_archivos: MAX_POR_ENTIDAD,
    });
  })

  // HU-08.1
  .post("/", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const form = await c.req.formData().catch(() => {
      throw new HTTPException(400, {
        message: "Envía el archivo como multipart/form-data",
      });
    });
    const { entidad, puedeSubir } = await cargarEntidad(db, yo, {
      solicitud_id: form.get("solicitud_id"),
      actividad_id: form.get("actividad_id"),
    });
    if (!puedeSubir)
      throw new HTTPException(403, {
        message: "No puedes adjuntar evidencias aquí",
      });

    const archivo = form.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0)
      throw new HTTPException(400, { message: "Adjunta un archivo" });
    if (archivo.size > MAX_BYTES)
      throw new HTTPException(413, { message: "El archivo supera los 10 MB" });
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    const formato = detectarFormato(archivo.name, bytes.subarray(0, 16));
    if ("error" in formato)
      throw new HTTPException(415, { message: formato.error });
    const descripcion =
      typeof form.get("descripcion") === "string"
        ? (form.get("descripcion") as string).trim().slice(0, 300) || null
        : null;
    const nombre = archivo.name
      .replace(/[\\/\u0000-\u001f]/g, "_")
      .slice(0, 200);

    const col = entidad.tipo === "solicitud" ? "solicitud_id" : "actividad_id";
    const n = await db
      .prepare(`SELECT COUNT(*) AS n FROM evidencia WHERE ${col} = ?`)
      .bind(entidad.id)
      .first<{ n: number }>();
    if ((n?.n ?? 0) >= MAX_POR_ENTIDAD)
      throw new HTTPException(409, {
        message: `Se alcanzó el máximo de ${MAX_POR_ENTIDAD} evidencias`,
      });

    // Primero R2; si D1 falla, se compensa borrando el objeto (HU-08.1).
    const clave = `${entidad.tipo === "solicitud" ? "solicitudes" : "actividades"}/${entidad.id}/${crypto.randomUUID()}.${formato.ext}`;
    await c.env.EVIDENCIAS.put(clave, bytes, {
      httpMetadata: { contentType: formato.mime },
      customMetadata: {
        subido_por: String(yo.id),
        nombre: encodeURIComponent(nombre),
      },
    });
    try {
      const insertar = db
        .prepare(
          `INSERT INTO evidencia (r2_key, nombre, mime, bytes, descripcion, ${col}, subido_por)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          clave,
          nombre,
          formato.mime,
          archivo.size,
          descripcion,
          entidad.id,
          yo.id,
        );
      const extra =
        entidad.tipo === "solicitud"
          ? [
              db
                .prepare(
                  `INSERT INTO solicitud_historial (solicitud_id, usuario_id, accion, estado_antes, estado_nuevo, comentario, detalle)
                   SELECT ?, ?, 'adjuntar', ?, ?, ?, ? WHERE changes() > 0`,
                )
                .bind(
                  entidad.id,
                  yo.id,
                  entidad.s.estado,
                  entidad.s.estado,
                  descripcion,
                  JSON.stringify({ archivo: nombre }),
                ),
              ...(await notificacionesDe(db, "adjuntar", entidad.s, yo)),
            ]
          : [
              auditar(db, {
                usuarioId: yo.id,
                accion: "adjuntar",
                entidad: "actividad",
                entidadId: entidad.id,
                detalle: { archivo: nombre, bytes: archivo.size },
                ip: c.req.header("cf-connecting-ip"),
              }),
            ];
      const [res] = await db.batch([insertar, ...extra]);
      const id = res.meta.last_row_id;
      return c.json(
        { id, nombre, bytes: archivo.size, mime: formato.mime },
        201,
      );
    } catch (e) {
      await c.env.EVIDENCIAS.delete(clave);
      throw e;
    }
  })

  // HU-08.3
  .get("/:id/archivo", async (c) => {
    const yo = c.get("usuario")!;
    const e = await c.env.DB.prepare(
      "SELECT r2_key, nombre, mime, solicitud_id, actividad_id FROM evidencia WHERE id = ?",
    )
      .bind(Number(c.req.param("id")) || 0)
      .first<{
        r2_key: string;
        nombre: string;
        mime: string;
        solicitud_id: number | null;
        actividad_id: number | null;
      }>();
    if (!e)
      throw new HTTPException(404, { message: "Evidencia no encontrada" });
    await cargarEntidad(c.env.DB, yo, e);
    const obj = await c.env.EVIDENCIAS.get(e.r2_key);
    if (!obj)
      throw new HTTPException(404, {
        message: "El archivo ya no está disponible",
      });
    const enLinea = Object.values(FORMATOS).some(
      (f) => f.mime === e.mime && f.enLinea,
    );
    return new Response(obj.body, {
      headers: {
        "Content-Type": e.mime,
        "Content-Length": String(obj.size),
        "Content-Disposition": `${enLinea ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(e.nombre)}`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
        "Cache-Control": "private, max-age=300",
      },
    });
  })

  // HU-08.4
  .delete("/:id", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const e = await db
      .prepare(
        "SELECT id, r2_key, nombre, solicitud_id, actividad_id, subido_por FROM evidencia WHERE id = ?",
      )
      .bind(Number(c.req.param("id")) || 0)
      .first<{
        id: number;
        r2_key: string;
        nombre: string;
        solicitud_id: number | null;
        actividad_id: number | null;
        subido_por: number;
      }>();
    if (!e)
      throw new HTTPException(404, { message: "Evidencia no encontrada" });
    const { entidad, puedeSubir, gestiona } = await cargarEntidad(db, yo, e);
    if (!puedeSubir || !(gestiona || e.subido_por === yo.id))
      throw new HTTPException(403, {
        message: "No puedes eliminar esta evidencia",
      });
    await db.batch([
      db.prepare("DELETE FROM evidencia WHERE id = ?").bind(e.id),
      auditar(db, {
        usuarioId: yo.id,
        accion: "eliminar_evidencia",
        entidad: entidad.tipo,
        entidadId: entidad.id,
        detalle: { evidencia_id: e.id, archivo: e.nombre },
        ip: c.req.header("cf-connecting-ip"),
      }),
    ]);
    await c.env.EVIDENCIAS.delete(e.r2_key);
    return c.json({ ok: true });
  });
