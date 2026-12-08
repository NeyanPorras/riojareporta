import { expect, test } from "@playwright/test";

// Test de ejemplo de B9: comprueba que la página de inicio se abre en un navegador real.
// Los recorridos completos (docs/pruebas.md, sección 3) se agregan con cada módulo.
test("la página de inicio muestra el nombre de la app", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("RiojaReporta");
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nuevo reclamo" })).toBeVisible();
});
