// Spec 11: carga sobre la entrada pública del sistema (CDN, caché KV, Worker y D1).
// Uso: k6 run -e ESCENARIO=humo|carga|pico [-e BASE_URL=...] tests/load/publico.js
import http from "k6/http";
import { check, sleep } from "k6";
import { BASE_URL, ESTADISTICAS, VER, pausa, resumen } from "./comun.js";

const ESCENARIOS = {
  humo: { executor: "constant-vus", vus: 1, duration: "30s" },
  carga: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "1m", target: 50 },
      { duration: "3m", target: 50 },
      { duration: "1m", target: 0 },
    ],
    gracefulRampDown: "10s",
  },
  pico: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "1m", target: 150 },
      { duration: "1m", target: 150 },
      { duration: "1m", target: 0 },
    ],
    gracefulRampDown: "10s",
  },
};

const ESCENARIO = __ENV.ESCENARIO || "humo";
if (!ESCENARIOS[ESCENARIO])
  throw new Error(
    `Escenario desconocido: ${ESCENARIO} (usa humo, carga o pico)`,
  );

export const options = {
  scenarios: { [ESCENARIO]: ESCENARIOS[ESCENARIO] },
  summaryTrendStats: ESTADISTICAS,
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    "http_req_duration{tipo:api}": ["p(95)<800"],
    "http_req_duration{tipo:estatico}": ["p(95)<500"],
    // Desglose por ruta en el resumen.
    "http_req_duration{ruta:index}": VER,
    "http_req_duration{ruta:js}": VER,
    "http_req_duration{ruta:servicios}": VER,
    "http_req_duration{ruta:ugel}": VER,
    "http_req_duration{ruta:health}": VER,
    "http_req_duration{ruta:me-sin-sesion}": VER,
  },
};

// Igual que un navegador: pide la respuesta comprimida (k6 no lo hace por defecto).
const CABECERAS = { "Accept-Encoding": "br, gzip, deflate" };

const pedir = (ruta, tipo, url, extra = {}) =>
  http.get(`${BASE_URL}${url}`, {
    headers: CABECERAS,
    tags: { ruta, tipo },
    ...extra,
  });

// El nombre del JavaScript principal lleva un hash: se toma del index una vez por VU.
let js = null;

export default function () {
  const index = pedir("index", "estatico", "/");
  check(index, { "index responde 200": (r) => r.status === 200 });
  if (js === null) {
    const m = String(index.body || "").match(/\/assets\/index-[\w-]+\.js/);
    js = m ? m[0] : "";
  }
  if (js)
    check(pedir("js", "estatico", js), {
      "js responde 200": (r) => r.status === 200,
    });

  check(pedir("servicios", "api", "/api/publico/servicios"), {
    "servicios responde 200": (r) => r.status === 200,
    "servicios es una lista": (r) => Array.isArray(r.json()),
  });
  check(pedir("ugel", "api", "/api/publico/ugel"), {
    "ugel responde 200": (r) => r.status === 200,
  });
  check(pedir("health", "api", "/api/health"), {
    "health con D1": (r) => r.status === 200 && r.json("db") === true,
  });
  // Sin sesión el middleware debe rechazar: 401 es la respuesta esperada.
  check(
    pedir("me-sin-sesion", "api", "/api/me", {
      responseCallback: http.expectedStatuses(401),
    }),
    { "sin sesión responde 401": (r) => r.status === 401 },
  );

  sleep(pausa());
}

export function handleSummary(data) {
  return resumen(ESCENARIO, data);
}
