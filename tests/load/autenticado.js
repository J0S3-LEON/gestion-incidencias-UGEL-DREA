// Spec 11 (opcional): lecturas con sesión, usando el token de una sesión real.
// Uso: k6 run -e TOKEN=<id token de Firebase> [-e BASE_URL=...] tests/load/autenticado.js
// El token vence en 1 hora. Solo hace lecturas: no crea ni modifica datos.
import http from "k6/http";
import { check, sleep } from "k6";
import { BASE_URL, ESTADISTICAS, VER, pausa, resumen } from "./comun.js";

const TOKEN = __ENV.TOKEN;
if (!TOKEN)
  throw new Error(
    "Falta el token: k6 run -e TOKEN=... tests/load/autenticado.js",
  );

export const options = {
  scenarios: {
    autenticado: { executor: "constant-vus", vus: 20, duration: "2m" },
  },
  summaryTrendStats: ESTADISTICAS,
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    "http_req_duration{tipo:api}": ["p(95)<1200"],
    "http_req_duration{ruta:me}": VER,
    "http_req_duration{ruta:solicitudes}": VER,
    "http_req_duration{ruta:notificaciones}": VER,
    "http_req_duration{ruta:reportes}": VER,
  },
};

const pedir = (ruta, url, extra = {}) =>
  http.get(`${BASE_URL}${url}`, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Accept-Encoding": "br, gzip, deflate",
    },
    tags: { ruta, tipo: "api" },
    ...extra,
  });

export function setup() {
  const r = pedir("me", "/api/me");
  if (r.status !== 200)
    throw new Error(
      `El token no es válido o venció (GET /api/me respondió ${r.status})`,
    );
}

export default function () {
  check(pedir("me", "/api/me"), { "me responde 200": (r) => r.status === 200 });
  check(pedir("solicitudes", "/api/solicitudes?vista=todas"), {
    "bandeja responde 200": (r) => r.status === 200,
  });
  check(pedir("notificaciones", "/api/notificaciones/contador"), {
    "contador responde 200": (r) => r.status === 200,
  });
  // El rol DOCENTE no tiene reportes: 403 también es una respuesta correcta.
  check(
    pedir("reportes", "/api/reportes", {
      responseCallback: http.expectedStatuses(200, 403),
    }),
    { "reportes responde": (r) => r.status === 200 || r.status === 403 },
  );
  sleep(pausa());
}

export function handleSummary(data) {
  return resumen("autenticado", data);
}
