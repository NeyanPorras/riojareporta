import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla de error (`app/error.tsx`, #120): reemplaza a la pantalla que falló, dentro del diseño de
// la app. Si una Server Action corta con `AccesoDenegado`, muestra su mensaje; cualquier otro error
// muestra un mensaje genérico, sin detalles internos.
//
// Las dos pruebas abren el formulario de una categoría nueva como administrador y lo envían. No se
// crea nada: la acción corta antes de escribir, o la respuesta se reemplaza antes de llegar.

const NUEVA_CATEGORIA = "/administracion/categorias/nueva";

// Sin service worker: `page.route` no ve lo que pasa por él (lo avisa la documentación de Playwright).
// Si el botón se toca antes de que cargue React, el formulario se envía como una navegación, el
// service worker de la app la reenvía y la categoría se crea de verdad. Pasó en GitHub Actions: la
// segunda prueba falló y la categoría apareció en el paso 1 del nuevo reclamo (#178).
test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR, serviceWorkers: "block" });

async function completarCategoria(page: Page) {
  await page.goto(NUEVA_CATEGORIA);
  await page.getByLabel("Nombre").fill("Categoría que no se crea");
  await page.getByLabel("Área que la atiende").selectOption("Secretaría de Ambiente");
}

test("si perdió el permiso con la pantalla abierta, se lo dice y lo lleva a su pantalla principal", async ({
  page,
  context,
}) => {
  await completarCategoria(page);
  // Como si la Municipalidad le hubiera cambiado el rol a vecino: desde acá, el navegador manda la
  // sesión de un vecino. La acción lo corta con `AccesoDenegado`.
  const { cookies } = JSON.parse(readFileSync(ARCHIVO_SESION_VECINO, "utf8"));
  await context.clearCookies();
  await context.addCookies(cookies);

  await page.getByRole("button", { name: "Crear categoría" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "No tenés permiso para hacer esto." })).toBeVisible();
  await expect(page.getByText("Puede que hayan cambiado tu rol.")).toBeVisible();
  // Volver a intentarlo daría lo mismo.
  await expect(page.getByRole("button", { name: "Probar de nuevo" })).toHaveCount(0);

  await page.getByRole("link", { name: "Volver al inicio" }).click();
  // Ahora es vecino: su pantalla principal es el mapa.
  await expect(page).toHaveURL("/");
});

test("si falla por otro motivo, muestra un mensaje genérico, sin detalles, y deja probar de nuevo", async ({ page }) => {
  await completarCategoria(page);
  // Como si el servidor hubiera fallado al guardar: la respuesta de la acción es un error con
  // detalles internos. Solo se reemplaza el envío del formulario (POST), no la carga de la página.
  const detalleInterno = 'error: relation "categoria" does not exist';
  await page.route(NUEVA_CATEGORIA, (ruta) =>
    ruta.request().method() === "POST"
      ? ruta.fulfill({ status: 500, contentType: "text/plain", body: detalleInterno })
      : ruta.fallback(),
  );

  await page.getByRole("button", { name: "Crear categoría" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Algo salió mal" })).toBeVisible();
  await expect(page.getByText("No pudimos completar lo que pediste.")).toBeVisible();
  await expect(page.getByText(detalleInterno)).toHaveCount(0);
  await expect(page.getByText("No tenés permiso")).toHaveCount(0);

  // "Probar de nuevo" vuelve a pedir la pantalla: el formulario vuelve a aparecer.
  await page.unroute(NUEVA_CATEGORIA);
  await page.getByRole("button", { name: "Probar de nuevo" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Nueva categoría" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Algo salió mal" })).toHaveCount(0);
});
