import { expect, test, type Page } from "@playwright/test";

// Pantalla 1, Ingreso (A4): coincide con el wireframe y sus dos botones funcionan.
// El ingreso con correo usa el servidor de verdad. Google se simula, porque necesitaría
// credenciales y una cuenta real: el test comprueba qué le pide la pantalla a Better Auth.

// Next.js también tiene un elemento `role="alert"` (el anunciador de rutas), así que el aviso
// se busca por su texto.
const aviso = (page: Page, texto: string) => page.getByRole("alert").filter({ hasText: texto });

test("muestra el logo, la frase y los dos botones del wireframe", async ({ page }) => {
  await page.goto("/ingreso");

  await expect(page).toHaveTitle("Ingreso · RiojaReporta");
  await expect(page.getByRole("img", { name: "RiojaReporta" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
  await expect(page.getByText("Reportá problemas de tu calle en segundos")).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar con correo electrónico" })).toBeVisible();
});

test("Entrar con Google lleva a Google y, si falla, pide volver a la pantalla de ingreso", async ({ page, baseURL }) => {
  let pedido: unknown;
  await page.route("**/api/auth/sign-in/social", async (ruta) => {
    pedido = ruta.request().postDataJSON();
    // En lugar de la dirección de Google, se devuelve una de la propia app para ver que el navegador la sigue.
    await ruta.fulfill({ json: { url: `${baseURL}/?vuelta-simulada-de-google`, redirect: true } });
  });
  await page.goto("/ingreso");

  await page.getByRole("button", { name: "Entrar con Google" }).click();

  await expect(page).toHaveURL(/\?vuelta-simulada-de-google$/);
  // Al volver de Google pasa por `/ingreso/continuar`, que lleva a cada rol a su pantalla (A6).
  expect(pedido).toEqual({ provider: "google", callbackURL: "/ingreso/continuar", errorCallbackURL: "/ingreso" });
});

test("si Google no pudo unir la cuenta, explica qué hacer", async ({ page }) => {
  await page.goto("/ingreso?error=account_not_linked");

  await expect(
    aviso(page, "Ese correo ya tiene una cuenta con contraseña. Entrá con tu correo electrónico."),
  ).toBeVisible();
});

// Quien se registra queda como vecino, así que termina en el mapa (A6).
test("Entrar con correo: crear una cuenta abre la sesión y lleva al mapa", async ({ page, context }, testInfo) => {
  const correo = `e2e-${testInfo.project.name}-${Date.now()}@ejemplo.com`;
  await page.goto("/ingreso");

  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
  await page.getByRole("button", { name: "¿No tenés cuenta? Creá una" }).click();
  await page.getByLabel("Nombre").fill("Vecina de prueba");
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill("una-clave-segura");
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/$/);
  const cookies = await context.cookies();
  expect(cookies.map((c) => c.name)).toContain("better-auth.session_token");
});

test("Entrar con correo: con datos incorrectos muestra el aviso y no sale de la pantalla", async ({ page }) => {
  await page.goto("/ingreso");

  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
  await page.getByLabel("Correo electrónico").fill("nadie-registrado@ejemplo.com");
  await page.getByLabel("Contraseña").fill("una-clave-cualquiera");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(aviso(page, "El correo o la contraseña no son correctos.")).toBeVisible();
  await expect(page).toHaveURL(/\/ingreso$/);
});

// No manda el formulario: cada ingreso fallido cuenta para el límite de Better Auth (unos 3 cada
// 10 segundos en producción), y el test de datos incorrectos ya usa los suyos.
test("el aviso de Google desaparece en cuanto se intenta entrar de otra forma", async ({ page }) => {
  const avisoDeGoogle = aviso(page, "Ese correo ya tiene una cuenta con contraseña.");
  await page.goto("/ingreso?error=account_not_linked");
  await expect(avisoDeGoogle).toBeVisible();

  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();

  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(avisoDeGoogle).toHaveCount(0);
});
