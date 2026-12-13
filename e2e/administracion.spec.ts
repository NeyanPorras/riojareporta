import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { AREAS_INICIALES, CATEGORIAS_INICIALES } from "@/shared/db/datos-iniciales";
import { PREFIJO_DE_ADMINISTRACION_DE_PRUEBA } from "./administracion-de-prueba-prefijo";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla 10, Administración, secciones Categorías (G8), Áreas (G9) y Operadores (G10): un
// administrador las crea, edita y da de baja; un operador no puede entrar.
//
// Corre en su propio proyecto, `administracion`, después de `celular` y `escritorio` (ver
// playwright.config.ts): una categoría nueva aparece en el paso 1 del nuevo reclamo, y
// `nuevo-reclamo.spec.ts` comprueba que ahí estén exactamente las iniciales.

const CATEGORIAS = "/administracion/categorias";
const AREAS = "/administracion/areas";
const OPERADORES = "/administracion/operadores";
// Las categorías, áreas y usuarios que crea este archivo empiezan con `PREFIJO`, y se borran al
// final (`administracion-de-prueba.ts`). Cada proceso de Playwright tiene su `CORRIDA`, con la hora
// y algo al azar: dos procesos que arrancan en el mismo milisegundo no comparten datos, y el
// `afterAll` de uno no borra lo que el otro todavía está usando (#189, #165). Cada test, en cada
// repetición, suma su número: con `--repeat-each`, las repeticiones no chocan entre sí. Se usa base
// 36 para que el prefijo sea corto: el nombre de una categoría tiene hasta 40 caracteres.
const CORRIDA = `${PREFIJO_DE_ADMINISTRACION_DE_PRUEBA}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;
let numeroDeTest = 0;
let PREFIJO = "";
test.beforeEach(() => {
  numeroDeTest += 1;
  PREFIJO = `${CORRIDA}-${numeroDeTest}`;
});

const administracionDePrueba = (...argumentos: string[]) =>
  execFileSync(process.execPath, ["--import", "tsx", "e2e/administracion-de-prueba.ts", ...argumentos], {
    stdio: ["ignore", "inherit", "inherit"],
  });

test.afterAll(() => {
  // Lo de todos los tests de este proceso, y nada de los demás.
  administracionDePrueba("borrar", CORRIDA);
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

test.describe("Áreas, con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("llega desde Categorías y ve las áreas con las categorías que atienden", async ({ page }) => {
    await page.goto(CATEGORIAS);
    await page.getByRole("navigation", { name: "Secciones de administración" }).getByRole("link", { name: "Áreas" }).click();

    await expect(page).toHaveURL(/\/administracion\/areas$/);
    await expect(page).toHaveTitle("Áreas · Administración · RiojaReporta");
    await expect(
      page.getByRole("navigation", { name: "Secciones de administración" }).getByRole("link", { name: "Áreas" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("columnheader")).toHaveText(["Nombre", "Categorías que atiende", "Activa", "Acciones"]);
    for (const nombre of AREAS_INICIALES) {
      const categoriaInicial = CATEGORIAS_INICIALES.find((categoria) => categoria.area === nombre)!.nombre;
      // Otro test de este archivo puede estar sumándole una categoría a la vez: alcanza con que esté la inicial.
      await expect(fila(page, nombre).getByRole("cell").first()).toContainText(categoriaInicial);
      await expect(fila(page, nombre).getByRole("cell").nth(1)).toHaveText("Sí");
      // Atiende categorías activas: no se puede dar de baja, y el aviso dice por qué.
      const baja = fila(page, nombre).getByRole("button", { name: "Dar de baja" });
      await expect(baja).toBeDisabled();
      await expect(baja).toHaveAccessibleDescription(/No se puede dar de baja mientras atienda categorías activas/);
    }
  });

  test("crea un área, la edita, la da de baja y de alta, y la baja depende de sus categorías", async ({ page }) => {
    const nombre = `${PREFIJO} Tránsito`;
    const nuevoNombre = `${PREFIJO} Dirección de Tránsito`;
    const categoria = `${PREFIJO} Semáforo apagado`;
    await page.goto(AREAS);

    // Alta. Primero con un nombre que ya existe, en otras mayúsculas.
    await page.getByRole("link", { name: "+ Nueva área" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Nueva área" })).toBeVisible();
    await page.getByLabel("Nombre").fill("mantenimiento VIAL");
    await page.getByRole("button", { name: "Crear área" }).click();
    await expect(page.getByText("Ya hay un área con ese nombre.")).toBeVisible();
    await expect(page.getByLabel("Nombre")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Nombre")).toHaveValue("mantenimiento VIAL");

    await page.getByLabel("Nombre").fill(nombre);
    await page.getByRole("button", { name: "Crear área" }).click();
    await expect(page).toHaveURL(/\/administracion\/areas$/);
    await expect(fila(page, nombre).getByRole("cell")).toHaveText(["Ninguna", "Sí", "EditarDar de baja"]);

    // Edición del nombre.
    await fila(page, nombre).getByRole("link", { name: "Editar" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Editar área" })).toBeVisible();
    await expect(page.getByLabel("Nombre")).toHaveValue(nombre);
    await page.getByLabel("Nombre").fill(nuevoNombre);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page).toHaveURL(/\/administracion\/areas$/);
    await expect(fila(page, nombre)).toHaveCount(0);

    // Sin categorías se puede dar de baja, y deja de ofrecerse para una categoría nueva.
    await fila(page, nuevoNombre).getByRole("button", { name: "Dar de baja" }).click();
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText(["Ninguna", "No", "EditarDar de alta"]);
    await page.goto(`${CATEGORIAS}/nueva`);
    await expect(page.getByLabel("Área que la atiende").getByRole("option", { name: nuevoNombre })).toHaveCount(0);

    // De alta otra vez, se ofrece, y una categoría nueva la usa.
    await page.goto(AREAS);
    await fila(page, nuevoNombre).getByRole("button", { name: "Dar de alta" }).click();
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText(["Ninguna", "Sí", "EditarDar de baja"]);
    await page.goto(`${CATEGORIAS}/nueva`);
    await page.getByLabel("Nombre").fill(categoria);
    await page.getByLabel("Área que la atiende").selectOption(nuevoNombre);
    await page.getByRole("button", { name: "Crear categoría" }).click();
    await expect(page).toHaveURL(/\/administracion\/categorias$/);

    // Mientras atienda esa categoría activa, no se puede dar de baja.
    await page.goto(AREAS);
    await expect(fila(page, nuevoNombre).getByRole("cell").first()).toHaveText(categoria);
    await expect(fila(page, nuevoNombre).getByRole("button", { name: "Dar de baja" })).toBeDisabled();

    // Con la categoría dada de baja, sí. Y entonces la categoría no se puede dar de alta.
    await page.goto(CATEGORIAS);
    await fila(page, categoria).getByRole("button", { name: "Dar de baja" }).click();
    await expect(fila(page, categoria).getByRole("button", { name: "Dar de alta" })).toBeEnabled();
    await page.goto(AREAS);
    await expect(fila(page, nuevoNombre).getByRole("cell").first()).toHaveText("Ninguna");
    await fila(page, nuevoNombre).getByRole("button", { name: "Dar de baja" }).click();
    await expect(fila(page, nuevoNombre).getByRole("cell")).toHaveText(["Ninguna", "No", "EditarDar de alta"]);
    await page.goto(CATEGORIAS);
    const alta = fila(page, categoria).getByRole("button", { name: "Dar de alta" });
    await expect(alta).toBeDisabled();
    await expect(alta).toHaveAccessibleDescription(/para darla de alta primero pasala a otra área con Editar/);
  });

  test("Cancelar vuelve a la tabla sin guardar", async ({ page }) => {
    await page.goto(`${AREAS}/nueva`);
    await page.getByLabel("Nombre").fill(`${PREFIJO} Cancelada`);

    await page.getByRole("link", { name: "Cancelar" }).click();

    await expect(page).toHaveURL(/\/administracion\/areas$/);
    await expect(fila(page, `${PREFIJO} Cancelada`)).toHaveCount(0);
  });

  test("editar un área que no existe vuelve a la tabla", async ({ page }) => {
    for (const id of ["999999", "abc"]) {
      await page.goto(`${AREAS}/${id}`);
      await expect(page).toHaveURL(/\/administracion\/areas$/);
    }
  });
});

test.describe("Operadores, con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("llega desde Áreas y ve los operadores con su área", async ({ page }) => {
    await page.goto(AREAS);
    await page
      .getByRole("navigation", { name: "Secciones de administración" })
      .getByRole("link", { name: "Operadores" })
      .click();

    await expect(page).toHaveURL(/\/administracion\/operadores$/);
    await expect(page).toHaveTitle("Operadores · Administración · RiojaReporta");
    await expect(
      page.getByRole("navigation", { name: "Secciones de administración" }).getByRole("link", { name: "Operadores" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("columnheader")).toHaveText(["Nombre", "Correo", "Área", "Acciones"]);
    // El operador que registra `preparar-base.ts`, en la primera área. La vecina y la administradora no
    // aparecen. Los de corridas anteriores vuelven a ser vecinos (#206); `first()` es por si en la base
    // de la computadora alguien más se llama igual.
    const operador = fila(page, "Operador de prueba").first();
    await expect(operador.getByRole("cell").nth(1)).toHaveText(AREAS_INICIALES[0]);
    await expect(fila(page, "Vecina de prueba")).toHaveCount(0);
    await expect(fila(page, "Administradora de prueba")).toHaveCount(0);
    await expect(operador.getByRole("button", { name: "Dar de baja" })).toHaveAccessibleDescription(/lo vuelve vecino/);
  });

  test("hace operador a un vecino por su correo, le cambia el área y lo da de baja", async ({ page }) => {
    const nombre = `${PREFIJO} Juana Pérez`;
    const correo = `e2e-operador-${PREFIJO.slice(PREFIJO_DE_ADMINISTRACION_DE_PRUEBA.length)}@ejemplo.com`;
    administracionDePrueba("usuario", nombre, correo);
    const [primera, segunda] = AREAS_INICIALES;
    await page.goto(OPERADORES);

    // Alta. Primero con un correo con el que nadie se registró.
    await page.getByRole("link", { name: "+ Nuevo operador" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Nuevo operador" })).toBeVisible();
    await page.getByLabel("Correo del usuario").fill("nadie@ejemplo.com");
    await page.getByLabel("Área").selectOption(primera);
    await page.getByRole("button", { name: "Hacer operador" }).click();
    await expect(page.getByText("No hay ningún usuario registrado con ese correo.", { exact: false })).toBeVisible();
    await expect(page.getByLabel("Correo del usuario")).toHaveAttribute("aria-invalid", "true");
    // Lo que se había escrito y elegido sigue ahí.
    await expect(page.getByLabel("Correo del usuario")).toHaveValue("nadie@ejemplo.com");
    await expect(page.getByLabel("Área").locator("option:checked")).toHaveText(primera);

    await page.getByLabel("Correo del usuario").fill(correo.toUpperCase());
    await page.getByRole("button", { name: "Hacer operador" }).click();
    await expect(page).toHaveURL(/\/administracion\/operadores$/);
    await expect(fila(page, nombre).getByRole("cell")).toHaveText([correo, primera, "EditarDar de baja"]);

    // Edición: otra área.
    await fila(page, nombre).getByRole("link", { name: "Editar" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Editar operador" })).toBeVisible();
    await expect(page.getByText(`(${correo})`, { exact: true })).toBeVisible();
    await expect(page.getByLabel("Área").locator("option:checked")).toHaveText(primera);
    await page.getByLabel("Área").selectOption(segunda);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page).toHaveURL(/\/administracion\/operadores$/);
    await expect(fila(page, nombre).getByRole("cell")).toHaveText([correo, segunda, "EditarDar de baja"]);

    // Baja: vuelve a ser vecino, así que sale de la tabla, y se lo puede volver a hacer operador.
    await fila(page, nombre).getByRole("button", { name: "Dar de baja" }).click();
    await expect(fila(page, nombre)).toHaveCount(0);
    await page.goto(`${OPERADORES}/nuevo`);
    await page.getByLabel("Correo del usuario").fill(correo);
    await page.getByLabel("Área").selectOption(segunda);
    await page.getByRole("button", { name: "Hacer operador" }).click();
    await expect(fila(page, nombre).getByRole("cell")).toHaveText([correo, segunda, "EditarDar de baja"]);
  });

  test("Cancelar vuelve a la tabla sin guardar", async ({ page }) => {
    await page.goto(`${OPERADORES}/nuevo`);
    await page.getByLabel("Correo del usuario").fill("vecina@ejemplo.com");

    await page.getByRole("link", { name: "Cancelar" }).click();

    await expect(page).toHaveURL(/\/administracion\/operadores$/);
  });

  test("editar a alguien que no es operador vuelve a la tabla", async ({ page }) => {
    for (const id of ["no-existe", "%E2%80%A6"]) {
      await page.goto(`${OPERADORES}/${id}`);
      await expect(page).toHaveURL(/\/administracion\/operadores$/);
    }
  });
});

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("no puede entrar: vuelve a su bandeja, y la bandeja no muestra Administración", async ({ page }) => {
    for (const ruta of [
      "/administracion",
      CATEGORIAS,
      `${CATEGORIAS}/nueva`,
      `${CATEGORIAS}/1`,
      AREAS,
      `${AREAS}/nueva`,
      `${AREAS}/1`,
      OPERADORES,
      `${OPERADORES}/nuevo`,
      `${OPERADORES}/1`,
    ]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/bandeja$/);
    }
    await expect(page.getByRole("link", { name: "Administración" })).toHaveCount(0);
  });
});

test.describe("con la sesión de un vecino", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("no puede entrar: vuelve al mapa", async ({ page }) => {
    for (const ruta of [CATEGORIAS, AREAS, OPERADORES]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/$/);
    }
  });
});

test("sin sesión, lleva al ingreso", async ({ page }) => {
  for (const ruta of [CATEGORIAS, AREAS, OPERADORES]) {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/ingreso$/);
  }
});
