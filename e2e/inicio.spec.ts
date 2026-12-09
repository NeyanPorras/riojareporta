import { expect, test } from "@playwright/test";

// Test de ejemplo de B9: comprueba que la página de inicio se abre en un navegador real.
// La pantalla del mapa, que es la de inicio, se prueba en `mapa.spec.ts`.
test("la página de inicio muestra el nombre de la app", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("RiojaReporta");
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
});
