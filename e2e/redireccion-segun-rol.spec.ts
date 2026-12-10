import { expect, test } from "@playwright/test";
import { ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Redirección según el rol al entrar (A6): un vecino llega al mapa; un operador o administrador,
// a la bandeja. Después de entrar, Google y el formulario de correo llevan a `/ingreso/continuar`,
// que decide el destino en el servidor. El ingreso por el formulario se prueba en `ingreso.spec.ts`.

test.describe("con la sesión de una vecina", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("al entrar llega al mapa", async ({ page }) => {
    await page.goto("/ingreso/continuar");

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "+ Nuevo reclamo" })).toBeVisible();
  });

  // Por ejemplo, alguien que tenía la bandeja guardada y volvió a ser vecino: no ve un error.
  test("si abre la bandeja, vuelve al mapa", async ({ page }) => {
    await page.goto("/bandeja");

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "+ Nuevo reclamo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reclamos del área" })).toHaveCount(0);
  });
});

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("al entrar llega a la bandeja del área", async ({ page }) => {
    await page.goto("/ingreso/continuar");

    await expect(page).toHaveURL(/\/bandeja$/);
    await expect(page).toHaveTitle("Bandeja · RiojaReporta");
    await expect(page.getByRole("heading", { level: 1, name: "Reclamos del área" })).toBeVisible();
  });
});

test("sin sesión, vuelve a la pantalla de ingreso", async ({ page }) => {
  await page.goto("/ingreso/continuar");

  await expect(page).toHaveURL(/\/ingreso$/);
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
});
