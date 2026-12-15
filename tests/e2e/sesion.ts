import type { Page } from "@playwright/test";

export const ADMIN = "jose.leon.27@unsch.edu.pe";
export const DIRECTOR = "dir.libertadores@ejemplo.pe";
export const ESPECIALISTA = "esp.huanta@ejemplo.pe";
export const DOCENTE = "doc.libertadores@ejemplo.pe";

/** Abre el sistema con la sesión simulada del usuario indicado ("" = sin sesión). */
export async function entrarComo(page: Page, email: string, hash = "") {
  await page.addInitScript(
    (e) => localStorage.setItem("capturas:email", e),
    email,
  );
  await page.goto(`/${hash}`);
}
