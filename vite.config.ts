import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), cloudflare()],
  // exceljs y jspdf se cargan solo al exportar (import dinámico), no afectan la carga inicial.
  build: { chunkSizeWarningLimit: 1000 },
});
