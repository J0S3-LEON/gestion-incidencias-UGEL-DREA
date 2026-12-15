import { HTTPException } from "hono/http-exception";

/** Lee un motivo obligatorio del cuerpo (mín. 5 caracteres, máx. 500). */
export async function leerMotivo(
  req: { json: () => Promise<unknown> },
  campo = "motivo",
): Promise<string> {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const motivo =
    typeof body[campo] === "string" ? (body[campo] as string).trim() : "";
  if (motivo.length < 5)
    throw new HTTPException(400, {
      message: "Indica el motivo (mínimo 5 caracteres)",
    });
  return motivo.slice(0, 500);
}

export const LIMITE_EXPORTACION = 5000;
