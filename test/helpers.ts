import { exports } from "cloudflare:workers";

let ipSeq = 0;
/** Llama al Worker real (rutas, middleware, D1 local). */
export function llamar(
  path: string,
  init: { method?: string; body?: unknown; token?: string; ip?: string } = {},
) {
  const headers: Record<string, string> = {
    "cf-connecting-ip": init.ip ?? `10.0.0.${++ipSeq}`,
  };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  return (exports as unknown as { default: Fetcher }).default.fetch(
    `https://drea.test/api${path}`,
    {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    },
  );
}

export const TOKEN = {
  admin: "uid-admin|admin@test.pe|1",
  ugel1: "uid-ugel1|ugel1@test.pe|1",
  desconocido: "uid-x|nadie@test.pe|1",
};

export const solicitudValida = (over: Record<string, unknown> = {}) => ({
  nombres: "María Quispe Huamán",
  dni: "45678912",
  email: `maria${Math.random().toString(36).slice(2, 8)}@test.pe`,
  celular: "987654321",
  cargo: "DIRECTOR",
  ugel_id: 1,
  codigo_modular: "0512345",
  nombre_institucion: "I.E. N° 38001 Ejemplo",
  motivo: "Directora designada 2026",
  ...over,
});
