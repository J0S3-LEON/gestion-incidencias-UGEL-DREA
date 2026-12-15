// Configuración SOLO para tomar capturas del sistema en local con datos de ejemplo (seed/ejemplos.sql).
// Simula la sesión de Firebase; nunca se usa para compilar ni desplegar producción.
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      {
        find: /^firebase\/auth$/,
        replacement: path.resolve(
          __dirname,
          "scripts/capturas/firebase-auth.ts",
        ),
      },
      {
        find: /^\.\/firebase-auth$/,
        replacement: path.resolve(
          __dirname,
          "scripts/capturas/verificar-token.ts",
        ),
      },
    ],
  },
});
