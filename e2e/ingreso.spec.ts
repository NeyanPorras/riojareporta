import { expect, test, type Page } from "@playwright/test";
import { enlaceDelCorreo } from "./correo-de-prueba-direccion";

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
    aviso(page, "Ese correo ya tiene una cuenta con contraseña sin verificar. Entrá con tu correo electrónico"),
  ).toBeVisible();
});

// Recorrido completo de la cuenta con correo (#115), con el servidor de verdad y los correos que recibe
// el servidor de prueba. Better Auth permite unos 3 ingresos cada 10 segundos por dirección IP: este test
// hace más, así que manda direcciones propias, distintas de la de los demás.
// Quien se registra queda como vecino, así que termina en el mapa (A6).
test("Entrar con correo: crear la cuenta, verificar el correo, entrar y elegir otra contraseña", async ({
  page,
  context,
}, testInfo) => {
  // El número de reintento evita repetir el correo si el test se vuelve a correr.
  const correo = `e2e-${testInfo.project.name}-${testInfo.retry}-${Date.now()}@ejemplo.com`;
  const hayCookieDeSesion = async () =>
    (await context.cookies()).some((cookie) => cookie.name === "better-auth.session_token");
  const entrar = async (contrasena: string) => {
    await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
    await page.getByLabel("Correo electrónico").fill(correo);
    await page.getByLabel("Contraseña").fill(contrasena);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  };

  const parteDeLaIp = () => Math.floor(Math.random() * 254) + 1;
  const usarOtraIp = () =>
    context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${parteDeLaIp()}.${parteDeLaIp()}.${parteDeLaIp()}` });
  await usarOtraIp();

  await page.goto("/ingreso");
  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
  await page.getByRole("button", { name: "¿No tenés cuenta? Creá una" }).click();
  await page.getByLabel("Nombre").fill("Vecina de prueba");
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill("una-clave-segura");
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  // Sin verificar el correo, la cuenta no entra.
  await expect(page.getByRole("heading", { name: "Revisá tu correo" })).toBeVisible();
  await expect(page.getByText(`Te mandamos un correo a ${correo}.`)).toBeVisible();
  expect(await hayCookieDeSesion()).toBe(false);
  await page.goto("/ingreso");
  await entrar("una-clave-segura");
  await expect(aviso(page, "Todavía no verificaste tu correo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mandar otro enlace" })).toBeVisible();

  // Abrir el enlace del correo no alcanza: con otra contraseña no la verifica (la cuenta pudo crearla otro).
  await page.goto(await enlaceDelCorreo(correo, "verificar="));
  await expect(page.getByRole("status")).toHaveText(
    "Falta un paso: entrá con tu correo y contraseña para verificar tu cuenta.",
  );
  await entrar("no-es-la-clave");
  await expect(aviso(page, "El correo o la contraseña no son correctos.")).toBeVisible();
  expect(await hayCookieDeSesion()).toBe(false);

  await usarOtraIp();
  await page.getByLabel("Contraseña").fill("una-clave-segura");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await hayCookieDeSesion()).toBe(true);

  await usarOtraIp();
  // Pide otra contraseña desde el ingreso, como si la hubiera olvidado.
  await context.clearCookies();
  await page.goto("/ingreso");
  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
  await page.getByRole("button", { name: "¿Olvidaste tu contraseña?" }).click();
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByRole("button", { name: "Mandar el enlace" }).click();
  await expect(page.getByText(`Si hay una cuenta con ${correo}`)).toBeVisible();

  await page.goto(await enlaceDelCorreo(correo, "/reset-password/"));
  await expect(page).toHaveURL(/\/ingreso\/nueva-contrasena\?token=/);
  await page.getByLabel("Contraseña nueva").fill("otra-clave-segura");
  await page.getByRole("button", { name: "Guardar la contraseña" }).click();
  await expect(page.getByRole("status")).toHaveText("Tu contraseña quedó cambiada. Ya podés entrar.");

  await page.getByRole("link", { name: "Ir al ingreso" }).click();
  await expect(page).toHaveURL(/\/ingreso$/);
  await entrar("otra-clave-segura");
  await expect(page).toHaveURL(/\/$/);
});

test("con un enlace vencido o usado, la pantalla de la contraseña nueva ofrece volver al ingreso", async ({ page }) => {
  await page.goto("/api/auth/reset-password/no-existe?callbackURL=%2Fingreso%2Fnueva-contrasena");

  await expect(aviso(page, "El enlace venció o ya se usó. Pedí otro.")).toBeVisible();
  await expect(page.getByLabel("Contraseña nueva")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ir al ingreso" })).toBeVisible();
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
  const avisoDeGoogle = aviso(page, "Ese correo ya tiene una cuenta con contraseña sin verificar.");
  await page.goto("/ingreso?error=account_not_linked");
  await expect(avisoDeGoogle).toBeVisible();

  await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();

  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(avisoDeGoogle).toHaveCount(0);
});
