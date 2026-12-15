import type { Env } from "../env";

/**
 * Acceso a Workers AI (spec 10). Aislado en este módulo para que las pruebas lo simulen
 * con vi.mock, igual que firebase-auth.
 */
export type MensajeIA = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** Respuesta completa (sin streaming). Lanza si el modelo falla. */
export async function generarTexto(
  env: Pick<Env, "AI" | "AI_MODEL">,
  messages: MensajeIA[],
  maxTokens = 400,
): Promise<string> {
  const r = (await env.AI.run(
    env.AI_MODEL as keyof AiModels,
    {
      messages,
      max_tokens: maxTokens,
      temperature: 0.2,
    } as never,
  )) as { response?: string };
  if (typeof r?.response !== "string") throw new Error("Respuesta de IA vacía");
  return r.response;
}

/** Respuesta en streaming SSE, tal como la entrega Workers AI. */
export async function generarStream(
  env: Pick<Env, "AI" | "AI_MODEL">,
  messages: MensajeIA[],
  maxTokens = 512,
): Promise<ReadableStream> {
  return (await env.AI.run(
    env.AI_MODEL as keyof AiModels,
    {
      messages,
      stream: true,
      max_tokens: maxTokens,
    } as never,
  )) as ReadableStream;
}
