import { expect, test } from "@playwright/test";
import { ADMIN, DIRECTOR, DOCENTE, ESPECIALISTA, entrarComo } from "./sesion";

test.describe("Acceso", () => {
  test("sin sesión se muestra la pantalla de ingreso", async ({ page }) => {
    await entrarComo(page, "");
    await expect(
      page.getByRole("button", { name: /Continuar con Google/ }),
    ).toBeVisible();
  });

  test("el menú cambia según el rol", async ({ page }) => {
    await entrarComo(page, DOCENTE, "#inicio");
    await expect(
      page
        .getByRole("link", { name: "Solicitudes" })
        .or(page.getByRole("button", { name: "Solicitudes" }))
        .first(),
    ).toBeVisible();
    await expect(page.getByText("Usuarios", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Reportes", { exact: true })).toHaveCount(0);
  });
});

test.describe("Solicitudes e incidencias", () => {
  test("un director registra una solicitud y la ve en su bandeja", async ({
    page,
  }) => {
    const asunto = `Prueba E2E ${Date.now()}`;
    await entrarComo(page, DIRECTOR, "#solicitudes");
    await page.getByRole("button", { name: "Nueva solicitud" }).click();
    const dialogo = page.getByRole("dialog");
    await dialogo
      .locator("select")
      .first()
      .selectOption({ label: "Constancia de trabajo" });
    await dialogo
      .getByPlaceholder("Resume el pedido en una línea")
      .fill(asunto);
    await dialogo
      .getByPlaceholder(/Detalla qué necesitas/)
      .fill(
        "Constancia de trabajo para la docente de 2.° grado, solicitada para un trámite bancario.",
      );
    await dialogo.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByText(asunto).first()).toBeVisible();
    await expect(page.getByText(/SOL-\d{4}-\d{6}/).first()).toBeVisible();
  });

  test("el detalle muestra la respuesta y el historial completo", async ({
    page,
  }) => {
    await entrarComo(page, ADMIN, "#solicitudes");
    await page.getByText("Todas", { exact: true }).click();
    await page.getByText("Filtraciones en el techo del pabellón B").click();
    await expect(page.getByText("Historial", { exact: true })).toBeVisible();
    await expect(page.getByText("Registró la solicitud")).toBeVisible();
    await expect(page.getByText("Cerró la solicitud")).toBeVisible();
    await expect(
      page.getByText("El techo ya no presenta filtraciones."),
    ).toBeVisible();
  });

  test("la vista de vencidas lista las solicitudes fuera de plazo", async ({
    page,
  }) => {
    await entrarComo(page, ADMIN, "#solicitudes");
    await page.getByText("Vencidas", { exact: true }).click();
    await expect(
      page.getByText("Aula de 3.° grado sin docente de Matemática"),
    ).toBeVisible();
    await expect(page.getByText(/Vencida hace/).first()).toBeVisible();
  });
});

test.describe("Actividades de supervisión", () => {
  test("el especialista ve su agenda y los compromisos de una actividad", async ({
    page,
  }) => {
    await entrarComo(page, ESPECIALISTA, "#actividades");
    await page.getByText("Lista", { exact: true }).click();
    await page
      .getByText("Asistencia técnica en gestión del riesgo de desastres")
      .click();
    await expect(
      page.getByText("Realizar un simulacro de sismo"),
    ).toBeVisible();
    await expect(page.getByText("Vencido")).toBeVisible();
  });
});

test.describe("Reportes", () => {
  test("el tablero muestra indicadores calculados", async ({ page }) => {
    await entrarComo(page, ADMIN, "#reportes");
    await expect(
      page.getByText("Atendidas en plazo", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Tendencia mensual", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Compromisos cumplidos", { exact: true }),
    ).toBeVisible();
  });
});

test.describe("Diseño adaptable", () => {
  test("en el celular la bandeja se puede usar @movil", async ({ page }) => {
    await entrarComo(page, DIRECTOR, "#solicitudes");
    await expect(
      page.getByRole("button", { name: "Nueva solicitud" }),
    ).toBeVisible();
    const ancho = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(ancho).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  });
});
