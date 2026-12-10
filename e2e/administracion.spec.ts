import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { CATEGORIAS_INICIALES } from "@/shared/db/datos-iniciales";
import { PREFIJO_DE_CATEGORIAS_DE_PRUEBA } from "./categorias-de-prueba-prefijo";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla 10, Administración, sección Categorías (G8): un administrador las crea, edita y da de
// baja; un operador no puede entrar.
//
// Corre en su propio proyecto, `administracion`, después de `celular` y `escritorio` (ver
// playwright.config.ts): una categoría nueva aparece en el paso 1 del nuevo reclamo, y
// `nuevo-reclamo.spec.ts` comprueba que ahí estén exactamente las iniciales.

const CATEGORIAS = "/administracion/categorias";
// Las categorías que crea este archivo empiezan así, y se borran al final (`categorias-de-prueba.ts`).
const PREFIJO = `${PREFIJO_DE_CATEGORIAS_DE_PRUEBA}${Date.now()}`;

test.afterAll(() => {
  execFileSync(process.execPath, ["--import", "tsx", "e2e/categorias-de-prueba.ts", "borrar", PREFIJO], {
    stdio: ["ignore", "inherit", "inherit"],
  });
});

const fila = (page: Page, nombre: string) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: nombre, exact: true }) });

test.describe("con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("llega desde la bandeja y ve las categorías con el área que las atiende", async ({ page }) => {
    await page.goto("/bandeja");
    await page.getByRole("link", { name: "Administración" }).click();

    await expect(page).toHaveURL(/\/administracion\/categorias$/);
    await expect(page).toHaveTitle("Categorías · Administración · RiojaReporta");
    await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Secciones de administración" }).getByRole("link", { name: "Categorías" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("columnheader")).toHaveText(["Nombre", "Área que la atiende", "Activa", "Acciones"]);
    for (const { nombre, area } of CATEGORIAS_INICIALES) {
      await expect(fila(page, nombre).getByRole("cell")).toHaveText([area, "Sí", "EditarDar de baja"]);
    }
  });

  test("crea una categoría, la edita y la da de baja, y el vecino deja de verla", async ({ page, browser }) => {
    const nombre = `${PREFIJO} Semáforo`;
    await page.goto(CATEGORIAS);

    // Alta. Primero con un nombre que ya existe, en otras mayúsculas.
    await page.getByRole("link", { name: "+ Nueva categoría" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Nueva categoría" })).toBeVisible();
    await page.getByLabel("Nombre").fill("bache");
    await page.getByLabel("Área que la atiende").selectOption("Secretaría de Ambiente");
    await page.getByRole("button", { name: "Crear categoría" }).click();
    await expect(page.getByText("Ya hay una categoría con ese nombre.")).toBeVisible();
    await expect(page.getByLabel("Nombre")).toHaveAttribute("aria-invalid", "true");
    // Lo que se había escrito sigue ahí.
    await expect(page.getByLabel("Área que la atiende").locator("option:checked")).toHaveText("Secretaría de Ambiente");

    await page.getByLabel("Nombre").fill(nombre);
    await page.getByRole("button", { name: "Crear categoría" }).click();
    await expect(page).toHaveURL(/\/administracion\/categorias$/);
    await expect(fila(page, nombre).getByRole("cell")).toHaveText(["Secretaría de Ambiente", "Sí", "EditarDar de baja"]);

    // Edición: otro nombre y otra área.
    const nuevoNombre = `${PREFIJO} Semáforo roto`;
    await fila(page, nombre).getByRole("link", { name: "Editar" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Editar categoría" })).toBeVisible();
    await expect(page.getByLabel("Nombre")).toHaveValue(nombre);
    await page.getByLabel("Nombre").fill(nuevoNombre);
    await page.getByLabel("Área que la atiende").selectOption("Dirección General de Electromecánica");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page).toHaveURL(/\/administracion\/categorias$/);
    await expect(fila(page, nombre)).toHaveCount(0);
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText([
      "Dirección General de Electromecánica",
      "Sí",
      "EditarDar de baja",
    ]);

    // Mientras está activa, el vecino la puede elegir.
    const vecino = await browser.newContext({ storageState: ARCHIVO_SESION_VECINO });
    const pantallaDelVecino = await vecino.newPage();
    await pantallaDelVecino.goto("/reclamos/nuevo");
    await expect(pantallaDelVecino.getByRole("button", { name: nuevoNombre })).toBeVisible();

    // Baja: sigue en la tabla, para poder darla de alta otra vez.
    await fila(page, nuevoNombre).getByRole("button", { name: "Dar de baja" }).click();
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText([
      "Dirección General de Electromecánica",
      "No",
      "EditarDar de alta",
    ]);
    await pantallaDelVecino.reload();
    await expect(pantallaDelVecino.getByRole("button", { name: "Bache" })).toBeVisible();
    await expect(pantallaDelVecino.getByRole("button", { name: nuevoNombre })).toHaveCount(0);
    await vecino.close();

    // Y de nuevo el alta.
    await fila(page, nuevoNombre).getByRole("button", { name: "Dar de alta" }).click();
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText([
      "Dirección General de Electromecánica",
      "Sí",
      "EditarDar de baja",
    ]);
  });

  test("Cancelar vuelve a la tabla sin guardar", async ({ page }) => {
    await page.goto(`${CATEGORIAS}/nueva`);
    await page.getByLabel("Nombre").fill(`${PREFIJO} Cancelada`);

    await page.getByRole("link", { name: "Cancelar" }).click();

    await expect(page).toHaveURL(/\/administracion\/categorias$/);
    await expect(fila(page, `${PREFIJO} Cancelada`)).toHaveCount(0);
  });

  test("editar una categoría que no existe vuelve a la tabla", async ({ page }) => {
    for (const id of ["999999", "abc"]) {
      await page.goto(`${CATEGORIAS}/${id}`);
      await expect(page).toHaveURL(/\/administracion\/categorias$/);
    }
  });
});

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("no puede entrar: vuelve a su bandeja, y la bandeja no muestra Administración", async ({ page }) => {
    for (const ruta of ["/administracion", CATEGORIAS, `${CATEGORIAS}/nueva`, `${CATEGORIAS}/1`]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/bandeja$/);
    }
    await expect(page.getByRole("link", { name: "Administración" })).toHaveCount(0);
  });
});

test.describe("con la sesión de un vecino", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("no puede entrar: vuelve al mapa", async ({ page }) => {
    await page.goto(CATEGORIAS);

    await expect(page).toHaveURL(/\/$/);
  });
});

test("sin sesión, lleva al ingreso", async ({ page }) => {
  await page.goto(CATEGORIAS);

  await expect(page).toHaveURL(/\/ingreso$/);
});
