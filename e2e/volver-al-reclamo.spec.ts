import { expect, test } from "@playwright/test";
import { ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Volver al reclamo después de ingresar desde su detalle (#157). El enlace "Ingresá" del detalle
// lleva a `/ingreso?volver=/reclamos/<id>` (lo prueba `detalle-reclamo.spec.ts`); al entrar, el
// navegador va a `/ingreso/continuar?volver=...`, y desde ahí el servidor lleva al vecino al reclamo.

const VOLVER = "%2Freclamos%2F12";

test("al entrar con el correo, la pantalla para volver pasa a /ingreso/continuar", async ({ page }) => {
  // Se simula que el correo y la contraseña son correctos: acá importa adónde va el navegador después.
  await page.route("**/api/auth/sign-in/email", (ruta) =>
    ruta.fulfill({ json: { redirect: false, token: "simulado", user: { id: "vecina" } } }),
  );
  const despues = page.waitForRequest((pedido) => pedido.url().includes("/ingreso/continuar"));
  await page.goto(`/ingreso?volver=${VOLVER}`);

  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
  await page.getByLabel("Correo electrónico").fill("vecina@ejemplo.com");
  await page.getByLabel("Contraseña").fill("una-clave-cualquiera");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  expect(new URL((await despues).url()).searchParams.get("volver")).toBe("/reclamos/12");
});

test("al entrar con Google, Google vuelve a /ingreso/continuar con la pantalla para volver", async ({ page, baseURL }) => {
  let pedido: unknown;
  await page.route("**/api/auth/sign-in/social", async (ruta) => {
    pedido = ruta.request().postDataJSON();
    await ruta.fulfill({ json: { url: `${baseURL}/?vuelta-simulada-de-google`, redirect: true } });
  });
  await page.goto(`/ingreso?volver=${VOLVER}`);

  await page.getByRole("button", { name: "Entrar con Google" }).click();

  await expect(page).toHaveURL(/\?vuelta-simulada-de-google$/);
  expect(pedido).toEqual({
    provider: "google",
    callbackURL: `/ingreso/continuar?volver=${VOLVER}`,
    errorCallbackURL: "/ingreso",
  });
});

test("una dirección de otro sitio en el ingreso no se pasa: Google vuelve a /ingreso/continuar sin ella", async ({ page, baseURL }) => {
  let pedido: { callbackURL?: string } = {};
  await page.route("**/api/auth/sign-in/social", async (ruta) => {
    pedido = ruta.request().postDataJSON();
    await ruta.fulfill({ json: { url: `${baseURL}/?vuelta-simulada-de-google`, redirect: true } });
  });
  await page.goto(`/ingreso?volver=${encodeURIComponent("https://otro-sitio.com")}`);

  await page.getByRole("button", { name: "Entrar con Google" }).click();

  await expect(page).toHaveURL(/\?vuelta-simulada-de-google$/);
  expect(pedido.callbackURL).toBe("/ingreso/continuar");
});

test.describe("con la sesión de una vecina", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("después de entrar vuelve al reclamo del que vino", async ({ page }) => {
    await page.goto(`/ingreso/continuar?volver=${VOLVER}`);

    await expect(page).toHaveURL(/\/reclamos\/12$/);
  });

  test("una dirección de otro sitio se ignora: va al mapa", async ({ page }) => {
    await page.goto(`/ingreso/continuar?volver=${encodeURIComponent("//otro-sitio.com")}`);

    await expect(page).toHaveURL(/localhost:3000\/$/);
  });
});

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("sigue yendo a la bandeja aunque haya una pantalla para volver", async ({ page }) => {
    await page.goto(`/ingreso/continuar?volver=${VOLVER}`);

    await expect(page).toHaveURL(/\/bandeja$/);
  });
});
