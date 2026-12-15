import { Hono } from "hono";
import { ROLES, type AppEnv } from "../env";
import { requireRol } from "../lib/auth";
import { catalogoParaAsistente, catalogoServicios } from "../lib/servicios";

const SYSTEM_PROMPT = `Eres el asistente virtual del Sistema de Gestión y Seguimiento de Servicios Educativos
de la Dirección Regional de Educación de Ayacucho (DREA). Ayudas a directores, docentes, especialistas y personal
de las UGEL a registrar solicitudes e incidencias, consultar su estado y entender los servicios.
Responde en español, de forma breve y clara. Si no sabes algo, dilo y sugiere contactar a la UGEL.
Para requisitos y plazos usa solo el catálogo de servicios que se incluye abajo; si un trámite no está
en el catálogo, dilo en lugar de inventarlo. Los plazos son en días hábiles.`;

type Msg = { role: "user" | "assistant"; content: string };

// Solo usuarios registrados: evita que cualquier cuenta de Google consuma la cuota de IA.
export const chat = new Hono<AppEnv>().post(
  "/",
  requireRol(...ROLES),
  async (c) => {
    const body = await c.req.json<{ messages: Msg[] }>();
    const historial = (body.messages ?? []).slice(-10).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content).slice(0, 2000),
    }));
    const u = c.get("usuario");
    const contexto = u ? `\nUsuario actual: ${u.nombres}, rol ${u.rol}.` : "";
    // Spec 04, HU-04.5: el catálogo vigente como contexto (desde KV, sin consultar D1 en cada mensaje).
    const catalogo = catalogoParaAsistente(
      await catalogoServicios(c.env).catch(() => []),
    );
    const servicios = catalogo
      ? `\n\nCatálogo de servicios vigente:\n${catalogo}`
      : "";

    const stream = await c.env.AI.run(
      c.env.AI_MODEL as keyof AiModels,
      {
        messages: [
          { role: "system", content: SYSTEM_PROMPT + contexto + servicios },
          ...historial,
        ],
        stream: true,
        max_tokens: 512,
      } as never,
    );

    return new Response(stream as ReadableStream, {
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
      },
    });
  },
);
