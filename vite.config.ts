import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // exceljs y jspdf se cargan solo al exportar (import dinámico), no afectan la carga inicial.
  build: { chunkSizeWarningLimit: 1000 },
});
