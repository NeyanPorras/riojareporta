import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Manual de usuario, sección "Ingreso y perfil" (C4): `docs/manual/ingreso-y-perfil.md`.
//
// Recorre las pantallas 1 y 7 en el estado que muestra cada captura del manual, y comprueba que
// cada texto que el manual cita entre comillas esté en el manual y en la pantalla. Así, si cambia
// un botón o un aviso, el test falla hasta que el manual se actualice.
//
// Con `ACTUALIZAR_CAPTURAS=1`, el proyecto `celular` además guarda las capturas en
// `docs/manual/capturas/` (ver `docs/manual/README.md`). Sin esa variable no escribe nada, así que
// en GitHub Actions solo comprueba.

const MANUAL = "docs/manual/ingreso-y-perfil.md";
const CARPETA_DE_CAPTURAS = "docs/manual/capturas";

const manual = () => readFileSync(MANUAL, "utf8");

/** Comprueba que el manual cite `texto` y que la pantalla lo muestre. */
async function citadoYVisible(page: Page, texto: string) {
  expect(manual(), `el manual cita "${texto}"`).toContain(`"${texto}"`);
  await expect(page.getByText(texto, { exact: true }).first()).toBeVisible();
}

/** Guarda la captura `nombre` del manual, solo en el celular y si se pidió con ACTUALIZAR_CAPTURAS. */
async function capturar(page: Page, testInfo: TestInfo, nombre: string) {
  expect(manual(), `el manual muestra la captura ${nombre}`).toContain(`src="capturas/${nombre}.png"`);
  if (!process.env.ACTUALIZAR_CAPTURAS || testInfo.project.name !== "celular") return;
  // Que la animación del foco o del cursor no quede a mitad de camino en la imagen.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: `${CARPETA_DE_CAPTURAS}/${nombre}.png`, animations: "disabled", caret: "hide" });
}

// Lo que el manual cita entre comillas pero no es de la app: el botón "Cancelar" de la pantalla de
// Google y el "Atrás" del navegador.
const TEXTOS_QUE_NO_SON_DE_LA_APP = ["Cancelar", "Atrás"];

// Cada texto que el manual cita entre comillas tiene que estar, también entre comillas, en este
// archivo: es decir, en una de las comprobaciones de abajo. Así, un texto que se suma al manual
// obliga a comprobarlo en la pantalla. No cuenta lo que está dentro de las etiquetas `<img>`, ni lo
// que está en los comentarios de este archivo, que no comprueban nada.
test("cada texto que cita el manual se comprueba en este test", () => {
  const citados = [...manual().replace(/<img [^>]*>/g, "").matchAll(/"([^"\n]+)"/g)].map((m) => m[1]);
  const esteTest = readFileSync("e2e/manual-ingreso-y-perfil.spec.ts", "utf8").replace(/^\s*\/\/.*$/gm, "");
  const sinComprobar = citados.filter(
    (texto) => !TEXTOS_QUE_NO_SON_DE_LA_APP.includes(texto) && !esteTest.includes(`"${texto}"`),
  );
  expect(sinComprobar).toEqual([]);
});

test("cada captura que muestra el manual existe", () => {
  const capturas = [...manual().matchAll(/src="(capturas\/[^"]+\.png)"/g)].map((m) => m[1]);
  expect(capturas.length).toBeGreaterThan(0);
  for (const captura of capturas) {
    expect(existsSync(`docs/manual/${captura}`), `existe docs/manual/${captura}`).toBe(true);
  }
});

test.describe("Pantalla 1, Ingreso", () => {
  test("los dos botones", async ({ page }, testInfo) => {
    await page.goto("/ingreso");

    await citadoYVisible(page, "Reportá problemas de tu calle en segundos");
    await citadoYVisible(page, "Entrar con Google");
    await citadoYVisible(page, "Entrar con correo electrónico");
    await capturar(page, testInfo, "ingreso");
  });

  test("entrar con el correo", async ({ page }, testInfo) => {
    await page.goto("/ingreso");
    await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();

    await citadoYVisible(page, "Correo electrónico");
    await citadoYVisible(page, "Contraseña");
    await citadoYVisible(page, "Entrar");
    await citadoYVisible(page, "¿No tenés cuenta? Creá una");
    await citadoYVisible(page, "¿Olvidaste tu contraseña?");
    await citadoYVisible(page, "Volver");
    await capturar(page, testInfo, "ingreso-con-correo");
  });

  test("crear una cuenta", async ({ page }, testInfo) => {
    await page.goto("/ingreso");
    await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
    await page.getByRole("button", { name: "¿No tenés cuenta? Creá una" }).click();

    await citadoYVisible(page, "Nombre");
    await citadoYVisible(page, "Crear cuenta");
    await citadoYVisible(page, "¿Ya tenés cuenta? Entrá");
    expect(manual()).toContain("al menos 8 caracteres");
    await expect(page.getByLabel("Contraseña")).toHaveAttribute("minlength", "8");
    await capturar(page, testInfo, "crear-cuenta");
  });

  // Las respuestas del servidor se simulan: cada ingreso o registro de verdad cuenta para el límite
  // de Better Auth, y `ingreso.spec.ts` ya prueba contra el servidor el caso de datos incorrectos.
  async function enviarCorreo(page: Page, ruta: string, respuesta: { status: number; json: object }) {
    await page.route(`**/api/auth/${ruta}`, (pedido) => pedido.fulfill(respuesta));
    await page.goto("/ingreso");
    await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
    if (ruta === "sign-up/email") {
      await page.getByRole("button", { name: "¿No tenés cuenta? Creá una" }).click();
      await page.getByLabel("Nombre").fill("Vecina");
    }
    await page.getByLabel("Correo electrónico").fill("vecina@ejemplo.com");
    await page.getByLabel("Contraseña").fill("una-clave-cualquiera");
    await page.getByRole("button", { name: ruta === "sign-up/email" ? "Crear cuenta" : "Entrar", exact: true }).click();
  }

  test("con el correo o la contraseña mal escritos", async ({ page }, testInfo) => {
    await enviarCorreo(page, "sign-in/email", {
      status: 401,
      json: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
    });

    await citadoYVisible(page, "El correo o la contraseña no son correctos.");
    await capturar(page, testInfo, "ingreso-con-error");
  });

  test("después de crear la cuenta, pide revisar el correo", async ({ page }, testInfo) => {
    await enviarCorreo(page, "sign-up/email", { status: 200, json: { token: null, user: {} } });

    await citadoYVisible(page, "Revisá tu correo");
    await citadoYVisible(page, "Mandar otro enlace");
    await expect(page.getByText("Te mandamos un correo a vecina@ejemplo.com.")).toBeVisible();
    await capturar(page, testInfo, "verificar-correo");

    await page.route("**/api/auth/send-verification-email", (ruta) => ruta.fulfill({ json: { status: true } }));
    await page.getByRole("button", { name: "Mandar otro enlace" }).click();
    await citadoYVisible(page, "Te mandamos otro correo.");
  });

  test("al volver del enlace del correo", async ({ page }) => {
    await page.goto("/ingreso?verificar=de-prueba");
    await citadoYVisible(page, "Falta un paso: entrá con tu correo y contraseña para verificar tu cuenta.");
  });

  test("entrar sin haber verificado el correo", async ({ page }) => {
    await enviarCorreo(page, "sign-in/email", {
      status: 403,
      json: { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" },
    });

    await citadoYVisible(page, "Todavía no verificaste tu correo. Buscá el enlace que te mandamos o pedí otro.");
    await citadoYVisible(page, "Mandar otro enlace");
  });

  test("recuperar la contraseña", async ({ page }, testInfo) => {
    await page.route("**/api/auth/request-password-reset", (ruta) => ruta.fulfill({ json: { status: true } }));
    await page.goto("/ingreso");
    await page.getByRole("button", { name: "Entrar con correo electrónico" }).click();
    await page.getByRole("button", { name: "¿Olvidaste tu contraseña?" }).click();
    await citadoYVisible(page, "Mandar el enlace");
    await capturar(page, testInfo, "recuperar-contrasena");
    await page.getByLabel("Correo electrónico").fill("vecina@ejemplo.com");
    await page.getByRole("button", { name: "Mandar el enlace" }).click();
    await citadoYVisible(page, "Revisá tu correo");
  });

  test("elegir una contraseña nueva", async ({ page }, testInfo) => {
    await page.route("**/api/auth/reset-password", (ruta) => ruta.fulfill({ json: { status: true } }));
    await page.goto("/ingreso/nueva-contrasena?token=de-prueba");
    await citadoYVisible(page, "Contraseña nueva");
    await citadoYVisible(page, "Guardar la contraseña");
    await capturar(page, testInfo, "nueva-contrasena");
    await page.getByLabel("Contraseña nueva").fill("una-clave-cualquiera");
    await page.getByRole("button", { name: "Guardar la contraseña" }).click();
    await citadoYVisible(page, "Tu contraseña quedó cambiada. Ya podés entrar.");
    await citadoYVisible(page, "Ir al ingreso");

    await page.goto("/ingreso/nueva-contrasena?error=INVALID_TOKEN");
    await citadoYVisible(page, "El enlace venció o ya se usó. Pedí otro.");
  });

  test("con demasiados intentos seguidos", async ({ page }) => {
    await enviarCorreo(page, "sign-in/email", { status: 429, json: { message: "Too many requests" } });

    await citadoYVisible(page, "Hubo demasiados intentos. Esperá un minuto y probá de nuevo.");
  });

  test("los avisos al volver de Google", async ({ page }) => {
    await page.goto("/ingreso?error=access_denied");
    await citadoYVisible(page, "Cancelaste el ingreso con Google. Podés intentar de nuevo.");

    await page.goto("/ingreso?error=account_not_linked");
    await citadoYVisible(
      page,
      "Ese correo ya tiene una cuenta con contraseña sin verificar. Entrá con tu correo electrónico y, si no sabés la contraseña, elegí una nueva.",
    );

    // Cualquier otro error de Google.
    await page.goto("/ingreso?error=server_error");
    await citadoYVisible(page, "No se pudo entrar con Google. Probá de nuevo.");
  });
});

test.describe("Pantalla 7, Perfil", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("el nombre, el correo y Cerrar sesión", async ({ page }, testInfo) => {
    await page.goto("/perfil");

    await citadoYVisible(page, "Perfil");
    await citadoYVisible(page, "Cerrar sesión");
    // La barra de pestañas del vecino (#199).
    const pestanas = page.getByRole("navigation").filter({ has: page.getByRole("link", { name: "Mis reclamos" }) });
    for (const pestana of ["Mapa", "Mis reclamos", "Perfil"]) {
      await expect(pestanas.getByRole("link", { name: pestana })).toBeVisible();
      expect(manual()).toContain(`"${pestana}"`);
    }
    await expect(page.getByText("Vecina de prueba", { exact: true })).toBeVisible();
    // El correo de la vecina de los tests lleva la hora en que se registró (e2e/preparar-base.ts).
    // En la captura se muestra uno fijo, para que la imagen no cambie cada vez que se actualiza.
    await page.getByText(/^e2e-vecina-\d+@ejemplo\.com$/).evaluate((correo) => {
      correo.textContent = "vecina@ejemplo.com";
    });
    await capturar(page, testInfo, "perfil");
  });

  test("si no se puede cerrar la sesión", async ({ page }) => {
    // Se simula que el servidor no responde: así la sesión de la vecina, que comparten los demás
    // tests, no se cierra de verdad.
    await page.route("**/api/auth/sign-out", (ruta) => ruta.fulfill({ status: 500, json: { message: "Error" } }));
    await page.goto("/perfil");
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await citadoYVisible(page, "No se pudo cerrar la sesión. Revisá la conexión y probá de nuevo.");
    await expect(page).toHaveURL(/\/perfil$/);
  });
});

test.describe("Pantalla 7, Perfil, con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("sin la barra de pestañas y con el enlace a la bandeja", async ({ page }) => {
    await page.goto("/perfil");

    await expect(page.getByRole("link", { name: "Mis reclamos" })).toHaveCount(0);
    await citadoYVisible(page, "← Volver a la bandeja");
    await page.getByRole("link", { name: "← Volver a la bandeja" }).click();
    await expect(page).toHaveURL(/\/bandeja$/);
  });
});

// "Después de entrar": el enlace "Ingresá" del detalle de un reclamo, para decir "Yo también".
// Usa un reclamo de prueba de la bandeja (ver `bandeja-de-prueba.ts`), que se borra al terminar.
test.describe("Ingresá desde el detalle de un reclamo", () => {
  let datos: { usuarioId: string; reclamos: { conAdhesiones: number } };

  const bandejaDePrueba = (...argumentos: string[]) =>
    execFileSync(process.execPath, ["--import", "tsx", "e2e/bandeja-de-prueba.ts", ...argumentos], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });

  test.beforeAll(() => {
    datos = JSON.parse(bandejaDePrueba("crear").trim().split("\n").at(-1)!);
  });

  test.afterAll(() => {
    if (datos) bandejaDePrueba("borrar", datos.usuarioId);
  });

  test("sin sesión invita a ingresar, y con sesión muestra Yo también", async ({ page, browser }) => {
    await page.goto(`/reclamos/${datos.reclamos.conAdhesiones}`);
    await citadoYVisible(page, "Ingresá");

    const vecina = await browser.newContext({ storageState: ARCHIVO_SESION_VECINO });
    const detalle = await vecina.newPage();
    await detalle.goto(`/reclamos/${datos.reclamos.conAdhesiones}`);
    await citadoYVisible(detalle, "Yo también");
    await vecina.close();
  });
});
