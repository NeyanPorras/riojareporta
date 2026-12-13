import { expect, test, type Page } from "@playwright/test";
import { irAlPaso3, simularMapa } from "./nuevo-reclamo-de-prueba";
import { sesionParaSubirFotos } from "./sesiones";

// Pantalla 4, Nuevo reclamo, pasos 4 y 5 (R8): la descripción y la dirección, la confirmación y el
// envío. Estos tests interceptan la subida de la foto (`simularAlmacenamiento`), así que la foto no
// llega al almacenamiento de prueba (ver `webServer` en playwright.config.ts) y `crearReclamo` no
// crea el reclamo. Por eso acá se prueba que el envío llega al servidor y que la pantalla muestra
// su respuesta; el recorrido completo, con el reclamo creado, lo prueba `crear-y-ver-mi-reclamo.spec.ts` (C1).

// Cada test sube una foto: usa una de las vecinas que suben fotos, para no llegar al límite por día (#188).
test.use({
  storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)),
  geolocation: { latitude: -29.418, longitude: -66.86 },
  permissions: ["geolocation"],
});

test.beforeEach(async ({ page }) => {
  await simularMapa(page);
});

async function irAlPaso4(page: Page) {
  await irAlPaso3(page);
  await expect(page.getByRole("status")).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Paso 4 de 5")).toBeVisible();
}

const descripcion = (page: Page) => page.getByLabel("Descripción (opcional)");
const direccion = (page: Page) => page.getByLabel("Dirección o referencia (opcional)");

test("en el paso 4 se escribe el problema y la dirección, el paso 5 los muestra, y al volver siguen escritos", async ({ page }) => {
  await irAlPaso4(page);
  await expect(page.getByRole("heading", { level: 2, name: "Descripción" })).toBeVisible();

  await descripcion(page).fill("Pozo grande frente a la escuela");
  await direccion(page).fill("Av. Ortiz de Ocampo y Bolívar");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 5 de 5")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Revisá tu reclamo" })).toBeVisible();
  await expect(page.getByText("Categoría: Bache")).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
  await expect(page.getByText("Av. Ortiz de Ocampo y Bolívar")).toBeVisible();
  await expect(page.getByText("Pozo grande frente a la escuela")).toBeVisible();

  await page.getByRole("button", { name: "Volver" }).click();
  await expect(descripcion(page)).toHaveValue("Pozo grande frente a la escuela");
  await expect(direccion(page)).toHaveValue("Av. Ortiz de Ocampo y Bolívar");
});

test("los dos textos son opcionales: sin escribir nada, el paso 5 lo dice", async ({ page }) => {
  await irAlPaso4(page);
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Sin dirección: queda el lugar que marcaste en el mapa.")).toBeVisible();
  await expect(page.getByText("Sin descripción.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar reclamo" })).toBeEnabled();
});

test("al enviar, el reclamo llega al servidor; si no lo crea, se ve el motivo y se puede volver a intentar", async ({ page }) => {
  await irAlPaso4(page);
  await descripcion(page).fill("Pozo grande");
  await page.getByRole("button", { name: "Siguiente" }).click();

  // La acción del servidor es un POST a la misma página, con el encabezado `Next-Action`.
  const respuesta = page.waitForResponse((r) => r.request().method() === "POST" && !!r.request().headers()["next-action"]);
  await page.getByRole("button", { name: "Enviar reclamo" }).click();
  expect((await respuesta).ok()).toBe(true);

  // La subida se interceptó: `crearReclamo` no encuentra la foto en el almacenamiento y lo dice.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("La foto 1 no terminó de subirse. Volvé a subirla.");
  await expect(page).toHaveURL(/\/reclamos\/nuevo$/);
  await expect(page.getByRole("button", { name: "Enviar reclamo" })).toBeEnabled();
});
