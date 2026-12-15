import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ROLES, type AppEnv, type Rol } from "../env";
import { requireRol } from "../lib/auth";
import { puedeVer, type SolicitudFlujo } from "../lib/flujo";
import { catalogoServicios } from "../lib/servicios";
import {
  REGLA_DATOS,
  leerSugerenciaIA,
  promptSugerencia,
  registrarUso,
  sugerirPorReglas,
} from "../lib/asistente";
import { generarTexto } from "../lib/ia";

export const ROL_TEXTO: Record<Rol, string> = {
  ADMIN: "administrador del sistema",
  DREA: "funcionario de la DREA",
  UGEL: "funcionario de UGEL",
  ESPECIALISTA: "especialista de UGEL",
  DIRECTOR: "director de institución educativa",
  DOCENTE: "docente",
};

const TTL_RESUMEN = 86_400;
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const sinMarcas = (t: unknown, max: number) =>
  String(t ?? "")
    .replace(/<\/?datos>/gi, "")
    .slice(0, max);

/** Asistente IA: funciones de apoyo fuera del chat (spec 10). */
export const asistente = new Hono<AppEnv>()
  .use("*", requireRol(...ROLES))

  // HU-10.2
  .post("/sugerir-servicio", async (c) => {
    const yo = c.get("usuario")!;
    const b = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const texto = `${txt(b.asunto)}\n${txt(b.descripcion)}`.trim();
    if (texto.length < 15)
      throw new HTTPException(400, {
        message: "Describe el pedido con un poco más de detalle",
      });
    await registrarUso(c.env.DB, yo.id, "sugerir");
    const catalogo = await catalogoServicios(c.env);
    if (!catalogo.length)
      return c.json({
        servicio_id: null,
        motivo: "No hay servicios activos",
        fuente: "reglas",
      });

    let ia: ReturnType<typeof leerSugerenciaIA> = null;
    try {
      ia = leerSugerenciaIA(
        await generarTexto(c.env, promptSugerencia(texto, catalogo), 150),
        catalogo,
      );
    } catch (e) {
      console.warn(
        `Sugerencia IA no disponible: ${(e as Error)?.message ?? e}`,
      );
    }
    if (ia?.servicio)
      return c.json({
        servicio_id: ia.servicio.id,
        nombre: ia.servicio.nombre,
        motivo: ia.motivo || "Corresponde a lo que describes.",
        fuente: "ia",
      });
    const reglas = sugerirPorReglas(texto, catalogo);
    if (reglas)
      return c.json({
        servicio_id: reglas.servicio.id,
        nombre: reglas.servicio.nombre,
        motivo: `Coincide con: ${reglas.comunes.slice(0, 4).join(", ")}.`,
        fuente: "reglas",
      });
    return c.json({
      servicio_id: null,
      motivo:
        ia?.motivo ||
        "Ningún servicio del catálogo coincide claramente. Revisa la lista o consulta a tu UGEL.",
      fuente: ia ? "ia" : "reglas",
    });
  })

  // HU-10.3
  .post("/solicitudes/:id/resumen", async (c) => {
    const yo = c.get("usuario")!;
    const db = c.env.DB;
    const s = await db
      .prepare(
        `SELECT s.id, s.codigo, s.asunto, s.descripcion, s.estado, s.instancia, s.ugel_id, s.institucion_id,
                s.solicitante_id, s.responsable_id, s.fecha_limite, s.respuesta, s.actualizado_en,
                sv.nombre AS servicio, i.nombre AS institucion
         FROM solicitud s LEFT JOIN servicio sv ON sv.id = s.servicio_id JOIN institucion i ON i.id = s.institucion_id
         WHERE s.id = ?`,
      )
      .bind(Number(c.req.param("id")) || 0)
      .first<
        SolicitudFlujo & Record<string, string | number | null> & { id: number }
      >();
    if (!s || !puedeVer(yo, s))
      throw new HTTPException(404, { message: "Solicitud no encontrada" });

    const clave = `resumen:v1:${s.id}:${s.actualizado_en}`;
    const enCache = await c.env.CACHE.get(clave);
    if (enCache) return c.json({ resumen: enCache, en_cache: true });

    await registrarUso(db, yo.id, "resumir");
    const { results: hist } = await db
      .prepare(
        `SELECT h.creado_en, h.accion, h.estado_nuevo, h.comentario, u.nombres AS usuario, u.rol
         FROM solicitud_historial h JOIN usuario u ON u.id = h.usuario_id
         WHERE h.solicitud_id = ? ORDER BY h.id DESC LIMIT 30`,
      )
      .bind(s.id)
      .all<Record<string, string | null>>();
    const datos = `<datos>
Solicitud ${s.codigo} de ${s.institucion}. Servicio: ${s.servicio ?? "—"}. Estado actual: ${s.estado}.
Fecha límite: ${s.fecha_limite ?? "—"}. Atiende la ${s.instancia}.
Asunto: ${sinMarcas(s.asunto, 200)}
Descripción: ${sinMarcas(s.descripcion, 2000)}
${s.respuesta ? `Respuesta dada: ${sinMarcas(s.respuesta, 1500)}` : "Aún sin respuesta."}
Historial (del más antiguo al más reciente):
${hist
  .reverse()
  .map(
    (h) =>
      `- ${h.creado_en} ${h.usuario} (${h.rol}): ${h.accion} → ${h.estado_nuevo}${h.comentario ? `: ${sinMarcas(h.comentario, 300)}` : ""}`,
  )
  .join("\n")}
</datos>`;
    let resumen: string;
    try {
      resumen = (
        await generarTexto(
          c.env,
          [
            {
              role: "system",
              content: `Resumes solicitudes de un sistema de gestión educativa para quien debe atenderlas.
Escribe en español de 3 a 5 viñetas cortas que empiecen con "- ": qué se pide, qué se ha hecho, estado actual y
qué falta o cuál es el siguiente paso. Sin introducción ni cierre.
${REGLA_DATOS}`,
            },
            { role: "user", content: datos },
          ],
          350,
        )
      ).trim();
    } catch (e) {
      console.warn(`Resumen IA no disponible: ${(e as Error)?.message ?? e}`);
      throw new HTTPException(503, {
        message: "El asistente no está disponible en este momento",
      });
    }
    if (!resumen)
      throw new HTTPException(503, {
        message: "El asistente no devolvió un resumen",
      });
    c.executionCtx.waitUntil(
      c.env.CACHE.put(clave, resumen, { expirationTtl: TTL_RESUMEN }),
    );
    return c.json({ resumen, en_cache: false });
  });
