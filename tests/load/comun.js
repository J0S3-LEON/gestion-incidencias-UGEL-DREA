// Utilidades compartidas por las pruebas de carga (spec 11).

export const BASE_URL = (
  __ENV.BASE_URL || "https://drea.jleonlab.online"
).replace(/\/$/, "");

export const ESTADISTICAS = [
  "avg",
  "min",
  "med",
  "p(90)",
  "p(95)",
  "p(99)",
  "max",
];

/** Umbral que siempre se cumple: solo sirve para que k6 muestre la submétrica en el resumen. */
export const VER = ["max>=0"];

/** Espera de 1 a 3 s entre acciones, como un usuario real. */
export const pausa = () => 1 + Math.random() * 2;

const ms = (v) => (v === undefined ? "—" : `${Math.round(v)} ms`);
const pct = (v) => (v === undefined ? "—" : `${(v * 100).toFixed(2)} %`);

/**
 * handleSummary: guarda el resumen completo (JSON) y una tabla en Markdown para el informe,
 * y muestra la tabla en la consola.
 */
export function resumen(nombre, data) {
  const fecha = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const base = `tests/load/resultados/${nombre}-${fecha}`;
  const m = data.metrics;

  const tiempos = Object.keys(m)
    .filter(
      (k) =>
        k.startsWith("http_req_duration{") && !k.includes("expected_response"),
    )
    .sort()
    .map((k) => {
      const v = m[k].values;
      const etiqueta = k.slice("http_req_duration{".length, -1);
      return `| ${etiqueta} | ${ms(v.med)} | ${ms(v["p(95)"])} | ${ms(v["p(99)"])} | ${ms(v.max)} |`;
    });

  const umbrales = [];
  for (const [metrica, v] of Object.entries(m))
    for (const [regla, r] of Object.entries(v.thresholds || {}))
      if (regla !== "max>=0")
        umbrales.push(
          `| \`${metrica}\` | \`${regla}\` | ${r.ok ? "✅ cumple" : "❌ no cumple"} |`,
        );
  const aprobado = umbrales.every((u) => u.includes("✅"));

  const g = (k, campo) => (m[k] ? m[k].values[campo] : undefined);
  const md = `# Prueba de carga: ${nombre}

- Destino: ${BASE_URL}
- Fecha: ${new Date().toISOString()}
- Duración: ${Math.round(data.state.testRunDurationMs / 1000)} s · VUs máximos: ${g("vus_max", "max") ?? "—"}
- Peticiones: ${g("http_reqs", "count") ?? 0} (${(g("http_reqs", "rate") ?? 0).toFixed(1)} por segundo) · iteraciones: ${g("iterations", "count") ?? 0}
- Peticiones fallidas: ${pct(g("http_req_failed", "rate"))} · checks correctos: ${pct(g("checks", "rate"))}
- **Resultado: ${aprobado ? "APROBADO" : "NO APROBADO"}**

## Tiempos de respuesta

| Grupo | p50 | p95 | p99 | máx. |
| ----- | --: | --: | --: | ---: |
${tiempos.join("\n")}

## Umbrales

| Métrica | Regla | Resultado |
| ------- | ----- | --------- |
${umbrales.join("\n")}
`;
  return {
    stdout: `\n${md}\n`,
    [`${base}.json`]: JSON.stringify(data, null, 2),
    [`${base}.md`]: md,
  };
}
