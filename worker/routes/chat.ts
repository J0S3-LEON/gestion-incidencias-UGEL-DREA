import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { ROLES, type AppEnv } from "../env";
import { requireRol } from "../lib/auth";
import { catalogoParaAsistente, catalogoServicios } from "../lib/servicios";
import {
  contextoSolicitudes,
  REGLA_DATOS,
  registrarUso,
} from "../lib/asistente";
import { generarStream, type MensajeIA } from "../lib/ia";
import { ROL_TEXTO } from "./asistente";

const SYSTEM_PROMPT = `Eres el asistente virtual del Sistema de Gestión y Seguimiento de Servicios Educativos
de la Dirección Regional de Educación de Ayacucho (DREA). Ayudas a directores, docentes, especialistas y personal
de las UGEL a registrar solicitudes e incidencias, consultar su estado y entender los servicios.
Responde en español, de forma breve y clara. Si no sabes algo, dilo y sugiere contactar a la UGEL.
Para requisitos y plazos usa solo el catálogo de servicios; si un trámite no está en el catálogo, dilo en lugar
de inventarlo. Los plazos son en días hábiles. Para el estado de una solicitud usa solo los datos del contexto.
Para registrar un pedido, indica que use el menú Solicitudes → Nueva solicitud.
${REGLA_DATOS}`;

type Msg = { role: "user" | "assistant"; content: string };

// Solo usuarios registrados: evita que cualquier cuenta de Google consuma la cuota de IA.
export const chat = new Hono<AppEnv>().post(
  "/",
  requireRol(...ROLES),
  async (c) => {
    const body = await c.req
      .json<{ messages?: Msg[] }>()
      .catch(() => ({}) as { messages?: Msg[] });
    const historial: MensajeIA[] = (
      Array.isArray(body.messages) ? body.messages : []
    )
      .slice(-10)
      .map((m) => ({
        role:
          m?.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: String(m?.content ?? "").slice(0, 2000),
      }))
      .filter((m) => m.content.trim());
    const ultima = [...historial].reverse().find((m) => m.role === "user");
    if (!ultima)
      throw new HTTPException(400, { message: "Escribe un mensaje" });

    const yo = c.get("usuario")!;
    await registrarUso(c.env.DB, yo.id, "chat");

    // Spec 04, HU-04.5: catálogo vigente (desde KV). Spec 10, HU-10.1: solicitudes del usuario.
    const [catalogo, solicitudes, ubicacion] = await Promise.all([
      catalogoServicios(c.env)
        .then((x) => catalogoParaAsistente(x, 6000))
        .catch(() => ""),
      contextoSolicitudes(c.env.DB, yo, ultima.content),
      c.env.DB.prepare(
        `SELECT (SELECT nombre FROM ugel WHERE id = ?) AS ugel, (SELECT nombre FROM institucion WHERE id = ?) AS ie`,
      )
        .bind(yo.ugel_id, yo.institucion_id)
        .first<{ ugel: string | null; ie: string | null }>(),
    ]);
    const contexto = `<datos>
Usuario actual: ${yo.nombres}, ${ROL_TEXTO[yo.rol]}${ubicacion?.ugel ? `, ${ubicacion.ugel}` : ""}${ubicacion?.ie ? `, ${ubicacion.ie}` : ""}.
Fecha de hoy: ${new Date().toISOString().slice(0, 10)}.

${solicitudes}

Catálogo de servicios vigente:
${catalogo || "(no disponible)"}
</datos>`;

    let stream: ReadableStream;
    try {
      stream = await generarStream(c.env, [
        { role: "system", content: `${SYSTEM_PROMPT}\n\n${contexto}` },
        ...historial,
      ]);
    } catch (e) {
      console.warn("Chat IA no disponible:", e);
      throw new HTTPException(503, {
        message:
          "El asistente no está disponible en este momento. Intenta en unos minutos.",
      });
    }
    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
      },
    });
  },
);
