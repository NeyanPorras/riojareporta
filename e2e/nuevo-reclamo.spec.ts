import { expect, test } from "@playwright/test";
import { CATEGORIAS_INICIALES } from "@/shared/db/datos-iniciales";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla 4, Nuevo reclamo (en pasos). R5: paso 1, elegir la categoría.

test.describe("con sesión de vecino", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("el paso 1 muestra la barra, el avance y una opción por categoría", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await expect(page).toHaveTitle("Nuevo reclamo · RiojaReporta");
    await expect(page.getByRole("link", { name: "Volver" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Nuevo reclamo" })).toBeVisible();
    await expect(page.getByText("Paso 1 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "¿Qué querés reportar?" })).toBeVisible();
    const opciones = page.getByRole("group", { name: "Categorías" }).getByRole("button");
    await expect(opciones).toHaveText(CATEGORIAS_INICIALES.map((c) => c.nombre));
  });

  test("al elegir una categoría pasa al paso 2, y al volver queda marcada", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await page.getByRole("button", { name: "Alumbrado" }).click();

    await expect(page.getByText("Paso 2 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Fotos (mínimo 1, máximo 3)" })).toBeVisible();

    await page.getByRole("button", { name: "Volver" }).click();

    await expect(page.getByText("Paso 1 de 5")).toBeVisible();
    await expect(page.getByRole("button", { name: "Alumbrado" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Bache" })).toHaveAttribute("aria-pressed", "false");
  });

  test("en el paso 1, Volver lleva al inicio", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await page.getByRole("link", { name: "Volver" }).click();

    await expect(page).toHaveURL(/\/$/);
  });
});

test("sin sesión, lleva a la pantalla de ingreso", async ({ page }) => {
  await page.goto("/reclamos/nuevo");

  await expect(page).toHaveURL(/\/ingreso$/);
});
