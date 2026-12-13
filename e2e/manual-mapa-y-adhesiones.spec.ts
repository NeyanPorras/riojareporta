import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { AVISO_SIN_MAPA, ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { mapaListoParaLaCaptura, numerosFijos, seccionDelManual, simularMapa } from "./manual-de-prueba";
import { borrarVecinas, crearVecina, esperarQueCargue } from "./recorrido-de-prueba";
import { ARCHIVO_SESION_OPERADOR } from "./sesiones";

// Manual de usuario, sección "Mapa y adhesiones" (C6): `docs/manual/mapa-y-adhesiones.md`.
//
// Recorre las pantallas 2 y 3 en el estado que muestra cada captura del manual, y comprueba que cada
// texto que el manual cita entre comillas esté en el manual y en la pantalla. Así, si cambia un botón
// o un aviso, el test falla hasta que el manual se actualice. Con `ACTUALIZAR_CAPTURAS=1`, el proyecto
// `celular` además guarda las capturas (ver `docs/manual/README.md` y `manual-de-prueba.ts`).

const { cadaCitadoSeComprueba, citadoYVisible, capturar, capturasExisten, manual } = seccionDelManual("mapa-y-adhesiones.md");

/** Foto de ejemplo para las capturas: un bache dibujado, no una foto de verdad. */
const FOTO = readFileSync("e2e/foto-del-manual.jpg");

test("cada texto que cita el manual se comprueba en este test", () => {
  cadaCitadoSeComprueba("e2e/manual-mapa-y-adhesiones.spec.ts", {
    "No se pudo cargar el mapa. Revisá tu conexión y volvé a abrir la página.": "se comprueba con `AVISO_SIN_MAPA`",
    "No hay reclamos de Basural.": "es un ejemplo: la categoría sin reclamos depende de la base",
    "Todavía no hay reclamos.": "la base de los tests siempre tiene reclamos: lo comprueba `src/modules/mapa/rules.test.ts`",
    "Ver y adherir": "es de la pantalla 4: lo comprueba `manual-nuevo-reclamo-y-mis-reclamos.spec.ts`",
  });
});

test("cada captura que muestra el manual existe", () => {
  capturasExisten();
});

// Pantalla 2, con los reclamos de `reclamos-de-prueba.ts`, los mismos que usa `mapa.spec.ts`: cada
// proceso pone sus pines en su propia fila, alrededor de la plaza.

type ReclamosDelMapa = {
  usuarioId: string;
  reclamos: { id: number; estado: string }[];
  categoriaVacia: { id: number; nombre: string } | null;
};

function reclamosDelMapa(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

test.describe("Pantalla 2, Mapa", () => {
  let datos: ReclamosDelMapa;
  const reclamo = (estado: string) => datos.reclamos.find((r) => r.estado === estado)!.id;
  const pin = (page: Page, id: number) => page.getByRole("link", { name: new RegExp(`^Reclamo ${id}:`) });
  const filtro = (page: Page) => page.getByRole("navigation", { name: "Filtrar por categoría" });

  test.beforeAll(() => {
    // Los datos son la última línea: antes puede haber avisos de Better Auth.
    datos = JSON.parse(reclamosDelMapa("crear", String(test.info().parallelIndex)).trim().split("\n").at(-1)!);
  });

  test.afterAll(() => {
    if (datos) reclamosDelMapa("borrar", datos.usuarioId);
  });

  test.beforeEach(({ page }) => simularMapa(page));

  test("la pantalla principal", async ({ page }, testInfo) => {
    await page.goto("/");

    await citadoYVisible(page, "RiojaReporta");
    await citadoYVisible(page, "+ Nuevo reclamo");
    for (const pestana of ["Mapa", "Mis reclamos", "Perfil"]) {
      await expect(page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: pestana })).toBeVisible();
      expect(manual()).toContain(`"${pestana}"`);
    }
    // Los pines se leen con su número, su categoría y su estado, como el ejemplo del manual.
    expect(manual()).toContain('"Reclamo 128: Bache, En proceso"');
    await expect(pin(page, reclamo("en_proceso"))).toHaveAccessibleName(`Reclamo ${reclamo("en_proceso")}: Bache, En proceso`);
    // Los anulados no están.
    await expect(pin(page, reclamo("anulado"))).toHaveCount(0);
    await mapaListoParaLaCaptura(page);
    await capturar(page, testInfo, "mapa");

    // Tocar un pin abre el detalle del reclamo.
    await pin(page, reclamo("recibido")).click();
    await expect(page).toHaveURL(new RegExp(`/reclamos/${reclamo("recibido")}$`));
    await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${reclamo("recibido")}` })).toBeVisible();
  });

  test("sin una sesión, Nuevo reclamo lleva al ingreso", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "+ Nuevo reclamo" }).click();
    await expect(page).toHaveURL(/\/ingreso$/);
  });

  test("filtrar por categoría", async ({ page }, testInfo) => {
    await page.goto("/");
    await citadoYVisible(page, "Todos");
    await citadoYVisible(page, "Alumbrado");
    await citadoYVisible(page, "Bache");
    await filtro(page).getByRole("link", { name: "Bache" }).click();

    await expect(page).toHaveURL(/\?categoria=\d+$/);
    await expect(filtro(page).getByRole("link", { name: "Bache" })).toHaveAttribute("aria-current", "page");
    await expect(pin(page, reclamo("en_proceso"))).toBeVisible();
    await expect(pin(page, reclamo("resuelto"))).toHaveCount(0);
    await mapaListoParaLaCaptura(page);
    await capturar(page, testInfo, "mapa-filtro");

    // Al volver atrás desde un reclamo, el mapa sigue filtrado.
    const filtrado = page.url();
    await pin(page, reclamo("en_proceso")).click();
    await expect(page).toHaveURL(new RegExp(`/reclamos/${reclamo("en_proceso")}$`));
    await page.goBack();
    await expect(page).toHaveURL(filtrado);
    await expect(filtro(page).getByRole("link", { name: "Bache" })).toHaveAttribute("aria-current", "page");

    // "← Volver al mapa", en cambio, vuelve con todos los reclamos.
    await pin(page, reclamo("en_proceso")).click();
    await citadoYVisible(page, "← Volver al mapa");
    await page.getByRole("link", { name: "← Volver al mapa" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(filtro(page).getByRole("link", { name: "Todos" })).toHaveAttribute("aria-current", "page");
    await expect(pin(page, reclamo("resuelto"))).toBeVisible();

    // "Todos" quita el filtro.
    await filtro(page).getByRole("link", { name: "Bache" }).click();
    await expect(pin(page, reclamo("resuelto"))).toHaveCount(0);
    await filtro(page).getByRole("link", { name: "Todos" }).click();
    await expect(pin(page, reclamo("resuelto"))).toBeVisible();
  });

  test("una categoría sin reclamos", async ({ page }) => {
    // Como en `mapa.spec.ts`: en una base de desarrollo con reclamos de todas las categorías, no hay cómo probarlo.
    test.skip(!datos.categoriaVacia, "Todas las categorías tienen reclamos en esta base");
    const { nombre } = datos.categoriaVacia!;
    await page.goto("/");
    await filtro(page).getByRole("link", { name: nombre }).click();

    // El manual da un ejemplo con otra categoría: la que no tiene reclamos depende de la base.
    expect(manual()).toMatch(/"No hay reclamos de [^"]+\."/);
    await expect(page.getByRole("status")).toHaveText(`No hay reclamos de ${nombre}.`);
  });

  test("si el mapa no carga", async ({ page }) => {
    await page.route(ESTILO_MAPA, (ruta) => ruta.abort());
    await page.goto("/");
    await citadoYVisible(page, AVISO_SIN_MAPA);
  });
});

// Pantalla 3, con los datos de `mis-reclamos-de-prueba.ts`, los mismos de la sección "Nuevo reclamo y
// Mis reclamos": el reclamo en Recibido es el 131 del manual, que acá ven los demás vecinos.

type Cookie = { name: string; value: string };
type DatosDePrueba = {
  usuarios: string[];
  cookieConReclamos: Cookie;
  cookieSinReclamos: Cookie;
  reclamos: { recibido: number; enProceso: number; resuelto: number; anulado: number };
  ajeno: number;
};

function misReclamosDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/mis-reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

/** El valor de un dato del detalle, por su nombre (por ejemplo, "Adhesiones"). */
const dato = (page: Page, nombre: string) =>
  page.locator("dt", { hasText: new RegExp(`^${nombre}$`) }).locator("xpath=following-sibling::dd[1]");

test.describe("Pantalla 3, Detalle de reclamo", () => {
  let datos: DatosDePrueba;

  test.beforeAll(() => {
    datos = JSON.parse(misReclamosDePrueba("crear").trim().split("\n").at(-1)!);
  });

  test.afterAll(() => {
    if (datos) misReclamosDePrueba("borrar", ...datos.usuarios);
  });

  async function abrir(page: Page, context: BrowserContext, baseURL: string | undefined, id: number, cookie?: Cookie) {
    // La foto del reclamo en Recibido está en un almacenamiento de prueba: se responde con la de ejemplo.
    await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
      ruta.fulfill({ status: 200, contentType: "image/jpeg", body: FOTO }),
    );
    if (cookie) await context.addCookies([{ ...cookie, url: baseURL! }]);
    await page.goto(`/reclamos/${id}`);
  }

  test("el detalle y Yo también", async ({ page, context, baseURL }, testInfo) => {
    const { recibido } = datos.reclamos;
    // Un vecino nuevo en cada test, que se borra con su adhesión: así el reclamo vuelve a no tener
    // adhesiones, también si el test se repite.
    const vecino = crearVecina();
    try {
      await abrir(page, context, baseURL, recibido, vecino.cookie);

      expect(manual()).toContain('"Reclamo 131"');
      await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${recibido}` })).toBeVisible();
      for (const nombre of ["Categoría", "Estado", "Dirección", "Adhesiones"]) await citadoYVisible(page, nombre);
      await expect(dato(page, "Dirección")).toHaveText("Av. Ortiz de Ocampo y Bolívar");
      // La descripción es solo para quien hizo el reclamo.
      await expect(page.getByText("Pozo grande frente a la escuela.")).toHaveCount(0);
      await citadoYVisible(page, "Todavía nadie adhirió");
      await citadoYVisible(page, "Yo también");
      await citadoYVisible(page, "← Volver al mapa");
      await esperarQueCargue(page.getByRole("img", { name: "Foto 1 de 1" }));
      await page.evaluate(() => window.scrollTo(0, 0));
      await numerosFijos(page, { [recibido]: 131 });
      await capturar(page, testInfo, "detalle-reclamo");

      await page.getByRole("button", { name: "Yo también" }).click();
      await citadoYVisible(page, "Adheriste a este reclamo.");
      await expect(page.getByRole("button", { name: "Yo también" })).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: "Yo también" })).toBeDisabled();
      await citadoYVisible(page, "1 vecino adhirió");
      await numerosFijos(page, { [recibido]: 131 });
      await capturar(page, testInfo, "detalle-reclamo-adherido");

      // Al volver a abrirlo, sigue marcado.
      await page.reload();
      await expect(page.getByText("Adheriste a este reclamo.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Yo también" })).toBeDisabled();
    } finally {
      borrarVecinas(vecino);
    }
  });

  test("sin dirección", async ({ page, context, baseURL }) => {
    // El reclamo de otro vecino, sin dirección.
    await abrir(page, context, baseURL, datos.ajeno);
    await citadoYVisible(page, "Sin dirección cargada");
  });

  test("quien hizo el reclamo no puede adherir", async ({ page, context, baseURL }) => {
    await abrir(page, context, baseURL, datos.reclamos.recibido, datos.cookieConReclamos);
    await citadoYVisible(page, "No podés adherir a tu propio reclamo.");
    await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
  });

  test("sin una sesión, invita a ingresar y volver al reclamo", async ({ page, context, baseURL }) => {
    const { recibido } = datos.reclamos;
    await abrir(page, context, baseURL, recibido);
    await citadoYVisible(page, "Ingresá");
    await expect(page.getByRole("link", { name: "Ingresá" })).toHaveAttribute("href", `/ingreso?volver=%2Freclamos%2F${recibido}`);
    await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
  });

  // Los datos de prueba no tienen un reclamo rechazado (lo rechaza un operador con un motivo). La regla
  // es la misma para Resuelto y Rechazado (`ESTADOS_QUE_ACEPTAN_ADHESION`), y los dos los prueba
  // `src/modules/mapa/rules.test.ts`.
  test("en un reclamo resuelto no hay botón", async ({ page, context, baseURL }) => {
    await abrir(page, context, baseURL, datos.reclamos.resuelto, datos.cookieSinReclamos);
    await expect(dato(page, "Estado")).toHaveText("Resuelto");
    await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
  });

  test.describe("con la sesión de un operador", () => {
    test.use({ storageState: ARCHIVO_SESION_OPERADOR });

    test("no hay botón", async ({ page, context, baseURL }) => {
      await abrir(page, context, baseURL, datos.reclamos.recibido);
      await expect(dato(page, "Estado")).toHaveText("Recibido");
      await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Ingresá" })).toHaveCount(0);
    });
  });
});
