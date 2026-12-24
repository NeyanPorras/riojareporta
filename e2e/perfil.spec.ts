import { expect, test } from "@playwright/test";
import { borrarVecinas, crearVecina, type Vecina } from "./recorrido-de-prueba";
import {
  ARCHIVO_SESION_OPERADOR,
  ARCHIVO_SESION_VECINO,
  archivoSesionOperadorParaCerrar,
  archivoSesionParaCerrar,
} from "./sesiones";

// Pantalla 7, Perfil (A7): muestra el nombre y el correo, y "Cerrar sesión" vuelve al ingreso.

test.describe("con la sesión de una vecina", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("muestra su nombre y su correo", async ({ page }) => {
    await page.goto("/perfil");

    await expect(page).toHaveTitle("Perfil · RiojaReporta");
    await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(page.getByText("Vecina de prueba", { exact: true })).toBeVisible();
    // El correo de la vecina de los tests lleva la hora en que se registró (e2e/preparar-base.ts).
    await expect(page.getByText(/^e2e-vecina-\d+@ejemplo\.com$/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
    // Es una de sus pantallas principales: tiene la barra de pestañas, con Perfil marcada (#138).
    await expect(
      page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Perfil" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: /Volver a la bandeja/ })).toHaveCount(0);
  });
});

// El perfil lo puede abrir cualquier rol, pero las pestañas del vecino no son para la Municipalidad (#214).
test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("no muestra las pestañas del vecino, y vuelve a la bandeja", async ({ page }) => {
    await page.goto("/perfil");

    await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
    await expect(page.getByText("Operador de prueba", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cambiar nombre" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Secciones" })).toHaveCount(0);

    await page.getByRole("link", { name: "← Volver a la bandeja" }).click();
    await expect(page).toHaveURL(/\/bandeja$/);
  });
});

// Cambiar el nombre (#241). Usa una vecina registrada solo para estos tests: la que comparten los
// demás tiene que conservar el suyo.
test.describe("Cambiar nombre", () => {
  let vecina: Vecina;
  test.beforeEach(async ({ context, baseURL }) => {
    vecina = crearVecina();
    await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
  });
  test.afterEach(() => borrarVecinas(vecina));

  test("guarda el nombre nuevo, y el perfil lo muestra", async ({ page }) => {
    await page.goto("/perfil");
    await expect(page.getByText("Vecina del recorrido", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Cambiar nombre" }).click();
    await expect(page.getByLabel("Nombre")).toHaveValue("Vecina del recorrido");
    await expect(page.getByLabel("Nombre")).toBeFocused();
    await expect(page.getByLabel("Nombre")).toHaveAccessibleDescription(
      "Después de cambiarlo, vas a tener que esperar 30 días para volver a hacerlo.",
    );
    await page.getByLabel("Nombre").fill("  Zulema Díaz ");
    await page.getByRole("button", { name: "Guardar" }).click();

    await expect(page.getByText("Zulema Díaz", { exact: true })).toBeVisible();
    // El círculo muestra la inicial del nombre nuevo.
    await expect(page.getByText("Z", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Nombre")).toHaveCount(0);
    // En lugar del botón dice desde cuándo se puede volver a cambiar.
    const espera = page.getByText(/^Podés volver a cambiar tu nombre desde el \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}\.$/);
    await expect(espera).toBeFocused();
    await expect(page.getByRole("button", { name: "Cambiar nombre" })).toHaveCount(0);
    // Quedó guardado, no solo en la pantalla.
    await page.reload();
    await expect(page.getByText("Zulema Díaz", { exact: true })).toBeVisible();
    await expect(espera).toBeVisible();
  });

  test("no guarda un nombre vacío y lo avisa, y Cancelar deja el que estaba", async ({ page }) => {
    await page.goto("/perfil");
    await page.getByRole("button", { name: "Cambiar nombre" }).click();
    await page.getByLabel("Nombre").fill("   ");
    await page.getByRole("button", { name: "Guardar" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Escribí tu nombre.");

    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("button", { name: "Cambiar nombre" })).toBeFocused();
    await expect(page.getByText("Vecina del recorrido", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Vecina del recorrido", { exact: true })).toBeVisible();
  });
});

test.describe("Cerrar sesión", () => {
  // Cerrar sesión borra la sesión de la base: se usa una preparada solo para este test, una por
  // proyecto, y no la de la vecina que comparten los demás (ver `archivoSesionParaCerrar`).
  // Por eso este test no se puede repetir ni reintentar: si un reintento falla porque `/perfil`
  // lleva al ingreso, el error que importa es el del primer intento (#144).
  test.use({ storageState: async ({}, usar, testInfo) => usar(archivoSesionParaCerrar(testInfo.project.name)) });

  test("vuelve al ingreso y la sesión ya no sirve", async ({ page, context }) => {
    await page.goto("/perfil");
    await expect(page.getByText("Vecina que cierra sesión", { exact: true })).toBeVisible();
    const cookieDeSesion = (await context.cookies()).find((c) => c.name === "better-auth.session_token");
    expect(cookieDeSesion).toBeDefined();

    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page).toHaveURL(/\/ingreso$/);
    await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
    expect((await context.cookies()).map((c) => c.name)).not.toContain("better-auth.session_token");

    // La sesión se borró también en el servidor: aunque alguien hubiera copiado la cookie, ya no sirve.
    await context.addCookies([cookieDeSesion!]);
    await page.goto("/perfil");
    await expect(page).toHaveURL(/\/ingreso$/);
  });
});

// El personal de la Municipalidad llega al perfil desde la bandeja, y ahí cierra la sesión (#227).
test.describe("Cerrar sesión desde la bandeja, con la sesión de un operador", () => {
  // Otra sesión del operador de prueba, solo para este test: cerrar sesión la borra (ver
  // `archivoSesionOperadorParaCerrar`). Por eso no se puede repetir ni reintentar.
  test.use({ storageState: async ({}, usar, testInfo) => usar(archivoSesionOperadorParaCerrar(testInfo.project.name)) });

  test("el enlace Perfil de la bandeja lleva al perfil, y Cerrar sesión vuelve al ingreso", async ({ page }) => {
    await page.goto("/bandeja");
    await page.getByRole("navigation", { name: "Panel municipal" }).getByRole("link", { name: "Perfil" }).click();

    await expect(page).toHaveURL(/\/perfil$/);
    await expect(page.getByText("Operador de prueba", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page).toHaveURL(/\/ingreso$/);
    await page.goto("/bandeja");
    await expect(page).toHaveURL(/\/ingreso$/);
  });
});

test("sin sesión, el perfil lleva al ingreso", async ({ page }) => {
  await page.goto("/perfil");

  await expect(page).toHaveURL(/\/ingreso$/);
  await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
});
