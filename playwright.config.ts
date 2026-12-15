import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas End to End (criterio 6). Corren contra una copia local del sistema (Vite + Worker + D1 local)
 * con los datos de seed/ejemplos.sql y una sesión simulada (vite.capturas.config.ts): no tocan producción.
 * Usan el navegador Microsoft Edge instalado, sin descargar navegadores.
 */
const PUERTO = 5174;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "tests/e2e/reporte", open: "never" }],
  ],
  globalSetup: "./tests/e2e/preparar.ts",
  use: {
    baseURL: `http://localhost:${PUERTO}/`,
    channel: "msedge",
    locale: "es-PE",
    timezoneId: "America/Lima",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "escritorio",
      use: { ...devices["Desktop Edge"], channel: "msedge" },
    },
    {
      name: "movil",
      use: { ...devices["Pixel 7"], channel: "msedge" },
      grep: /@movil/,
    },
  ],
  webServer: {
    command: `npx vite --config vite.capturas.config.ts --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}/api/health`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
