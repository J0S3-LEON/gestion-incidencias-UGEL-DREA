import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ROLES, type AppEnv } from "../env";
import { requireRol } from "../lib/auth";
import { catalogoParaAsistente, catalogoServicios } from "../lib/servicios";
import {
  contextoActividades,
  contextoIndicadores,
  contextoSolicitudes,
  REGLA_DATOS,
  registrarUso,
  TEMA_ACTIVIDADES,
  TEMA_INDICADORES,
  trataDe,
} from "../lib/asistente";
import { generarStream, type MensajeIA } from "../lib/ia";
import { ROL_TEXTO } from "./asistente";

const SYSTEM_PROMPT = `Eres el asistente virtual del Sistema de Gestión y Seguimiento de Servicios Educativos
de la Dirección Regional de Educación de Ayacucho (DREA). Ayudas a directores, docentes, especialistas y personal
de las UGEL a registrar solicitudes e incidencias, consultar su estado, entender los servicios, revisar sus
actividades de supervisión y compromisos, y (según su rol) conocer los indicadores de gestión.
Responde en español, de forma breve y clara. Si no sabes algo, dilo y sugiere contactar a la UGEL.
Para requisitos y plazos usa solo el catálogo de servicios; si un trámite no está en el catálogo, dilo en lugar
de inventarlo. Los plazos son en días hábiles. Para el estado de una solicitud, las actividades, los compromisos y las cifras usa solo los datos del contexto;
si un bloque no aparece, di que no tienes esa información en este momento.
Para registrar un pedido, indica que use el menú Solicitudes → Nueva solicitud.
${REGLA_DATOS}`;

type Msg = { role: "user" | "assistant"; content: string };

/** Spec 10, HU-10.6: mensajes que se muestran al abrir el chat, contexto que recibe el modelo y retención. */
export const HISTORIAL_VISIBLE = 50;
export const HISTORIAL_CONTEXTO = 10;
export const HISTORIAL_MAXIMO = 200;

/** Texto de un evento SSE de Workers AI (formato propio u OpenAI, según el modelo). */
function textoDeEvento(data: string): string {
  try {
    const j = JSON.parse(data) as {
      response?: unknown;
      choices?: { delta?: { content?: unknown } }[];
    };
    if (typeof j.response === "string") return j.response;
    const d = j.choices?.[0]?.delta?.content;
    return typeof d === "string" ? d : "";
  } catch {
    return "";
  }
}

/**
 * Reenvía el stream tal cual y, cuando termina, entrega el texto completo.
 * Si el cliente corta la conexión antes del final no se llama a `alTerminar`.
 */
function acumular(
  stream: ReadableStream,
  alTerminar: (texto: string) => Promise<void>,
): ReadableStream {
  const decoder = new TextDecoder();
  let buffer = "";
  let texto = "";
  const leer = (lineas: string[]) => {
    for (const l of lineas) {
      const data = l.replace(/^data:\s?/, "").trim();
      if (data && data !== "[DONE]") texto += textoDeEvento(data);
    }
  };
  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, ctrl) {
        ctrl.enqueue(chunk);
        buffer += decoder.decode(chunk, { stream: true });
        const lineas = buffer.split("\n");
        buffer = lineas.pop() ?? "";
        leer(lineas);
      },
      async flush() {
        leer([buffer + decoder.decode()]);
        try {
          await alTerminar(texto);
        } catch (e) {
          console.warn(
            `No se guardó el historial: ${(e as Error)?.message ?? e}`,
          );
        }
      },
    }),
  );
}

// Solo usuarios registrados: evita que cualquier cuenta de Google consuma la cuota de IA.
export const chat = new Hono<AppEnv>()
  .get("/historial", requireRol(...ROLES), async (c) => {
    const yo = c.get("usuario")!;
    const { results } = await c.env.DB.prepare(
      `SELECT role, content FROM (
         SELECT id, rol AS role, contenido AS content FROM asistente_mensaje
         WHERE usuario_id = ? ORDER BY id DESC LIMIT ?
       ) ORDER BY id`,
    )
      .bind(yo.id, HISTORIAL_VISIBLE)
      .all<Msg>();
    return c.json({ mensajes: results });
  })
  .delete("/historial", requireRol(...ROLES), async (c) => {
    const yo = c.get("usuario")!;
    await c.env.DB.prepare(`DELETE FROM asistente_mensaje WHERE usuario_id = ?`)
      .bind(yo.id)
      .run();
    return c.json({ ok: true });
  })
  .post("/", requireRol(...ROLES), async (c) => {
    // `mensaje` es el formato actual; `messages` (solo se usa el último del usuario) se acepta
    // para pestañas abiertas con la versión anterior de la interfaz.
    const body = await c.req
      .json<{ mensaje?: unknown; messages?: Msg[] }>()
      .catch(() => ({}) as { mensaje?: unknown; messages?: Msg[] });
    const anterior = Array.isArray(body.messages)
      ? [...body.messages].reverse().find((m) => m?.role === "user")?.content
      : undefined;
    const pregunta = String(body.mensaje ?? anterior ?? "")
      .trim()
      .slice(0, 2000);
    if (!pregunta)
      throw new HTTPException(400, { message: "Escribe un mensaje" });
    const ultima: MensajeIA = { role: "user", content: pregunta };

    const yo = c.get("usuario")!;
    await registrarUso(c.env.DB, yo.id, "chat");

    // Spec 04, HU-04.5: catálogo vigente (desde KV). Spec 10, HU-10.1: solicitudes del usuario.
    const [
      catalogo,
      solicitudes,
      ubicacion,
      previos,
      actividades,
      indicadores,
    ] = await Promise.all([
      catalogoServicios(c.env)
        .then((x) => catalogoParaAsistente(x, 6000))
        .catch(() => ""),
      contextoSolicitudes(c.env.DB, yo, ultima.content),
      c.env.DB.prepare(
        `SELECT (SELECT nombre FROM ugel WHERE id = ?) AS ugel, (SELECT nombre FROM institucion WHERE id = ?) AS ie`,
      )
        .bind(yo.ugel_id, yo.institucion_id)
        .first<{ ugel: string | null; ie: string | null }>(),
      // HU-10.6: el contexto sale del historial guardado, no de lo que envía el navegador.
      c.env.DB.prepare(
        `SELECT role, content FROM (
           SELECT id, rol AS role, contenido AS content FROM asistente_mensaje
           WHERE usuario_id = ? ORDER BY id DESC LIMIT ?
         ) ORDER BY id`,
      )
        .bind(yo.id, HISTORIAL_CONTEXTO)
        .all<Msg>()
        .then((r) => r.results),
      // HU-10.7 y HU-10.8: solo si la pregunta trata del tema.
      trataDe(TEMA_ACTIVIDADES, pregunta)
        ? contextoActividades(c.env.DB, yo)
        : Promise.resolve(""),
      trataDe(TEMA_INDICADORES, pregunta)
        ? contextoIndicadores(c.env, yo).catch(() => "")
        : Promise.resolve(""),
    ]);
    const contexto = `<datos>
Usuario actual: ${yo.nombres}, ${ROL_TEXTO[yo.rol]}${ubicacion?.ugel ? `, ${ubicacion.ugel}` : ""}${ubicacion?.ie ? `, ${ubicacion.ie}` : ""}.
Fecha de hoy: ${new Date().toISOString().slice(0, 10)}.

${solicitudes}
${actividades ? `\n${actividades}\n` : ""}${indicadores ? `\n${indicadores}\n` : ""}
Catálogo de servicios vigente:
${catalogo || "(no disponible)"}
</datos>`;

    let stream: ReadableStream;
    try {
      stream = await generarStream(c.env, [
        { role: "system", content: `${SYSTEM_PROMPT}\n\n${contexto}` },
        ...previos,
        ultima,
      ]);
    } catch (e) {
      console.warn(`Chat IA no disponible: ${(e as Error)?.message ?? e}`);
      throw new HTTPException(503, {
        message:
          "El asistente no está disponible en este momento. Intenta en unos minutos.",
      });
    }
    const db = c.env.DB;
    const guardar = async (respuesta: string) => {
      if (!respuesta.trim()) return;
      await db.batch([
        db
          .prepare(
            `INSERT INTO asistente_mensaje (usuario_id, rol, contenido) VALUES (?, 'user', ?), (?, 'assistant', ?)`,
          )
          .bind(yo.id, pregunta, yo.id, respuesta),
        db
          .prepare(
            `DELETE FROM asistente_mensaje WHERE usuario_id = ? AND id NOT IN (
               SELECT id FROM asistente_mensaje WHERE usuario_id = ? ORDER BY id DESC LIMIT ?
             )`,
          )
          .bind(yo.id, yo.id, HISTORIAL_MAXIMO),
      ]);
    };
    return new Response(acumular(stream, guardar), {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
      },
    });
  });
