import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { fechasFijas, numerosFijos } from "./manual-de-prueba";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";

// Manual de usuario, sección "Panel municipal" (C7): `docs/manual/panel-municipal.md`.
//
// Recorre las pantallas 8, 9 y 10 en el estado que muestra cada captura del manual, y comprueba que
// cada texto que el manual cita entre comillas esté en el manual y en la pantalla. Así, si cambia
// un botón o un aviso, el test falla hasta que el manual se actualice.
//
// Con `ACTUALIZAR_CAPTURAS=1`, el proyecto `escritorio` además guarda las capturas en
// `docs/manual/capturas/` (ver `docs/manual/README.md`): el panel se usa desde la computadora. Sin
// esa variable no escribe nada, así que en GitHub Actions solo comprueba.
//
// Usa los reclamos de prueba de la bandeja (ver `bandeja-de-prueba.ts`). No crea categorías, áreas
// ni operadores: aparecerían en las pantallas que prueban los demás tests.

const MANUAL = "docs/manual/panel-municipal.md";
const CARPETA_DE_CAPTURAS = "docs/manual/capturas";

const manual = () => readFileSync(MANUAL, "utf8");

/** Comprueba que el manual cite `texto` y que la pantalla lo muestre. */
async function citadoYVisible(page: Page, texto: string) {
  expect(manual(), `el manual cita "${texto}"`).toContain(`"${texto}"`);
  await expect(page.getByText(texto, { exact: true }).first()).toBeVisible();
}

/** Guarda la captura `nombre` del manual, solo en la computadora y si se pidió con ACTUALIZAR_CAPTURAS. */
async function capturar(page: Page, testInfo: TestInfo, nombre: string) {
  expect(manual(), `el manual muestra la captura ${nombre}`).toContain(`src="capturas/${nombre}.png"`);
  if (!process.env.ACTUALIZAR_CAPTURAS || testInfo.project.name !== "escritorio") return;
  // Que la animación del foco o del cursor no quede a mitad de camino en la imagen.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: `${CARPETA_DE_CAPTURAS}/${nombre}.png`, animations: "disabled", caret: "hide" });
}

type Datos = {
  usuarioId: string;
  reclamos: { conAdhesiones: number; sinAdhesiones: number; anulado: number; deOtraArea: number };
};

function bandejaDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/bandeja-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

/** Un reclamo recibido nuevo, para cambiarle el estado sin tocar los que miran los demás tests. */
function reclamoRecibido(): number {
  return JSON.parse(bandejaDePrueba("recibido", datos.usuarioId).trim().split("\n").at(-1)!).id;
}

// La foto de ejemplo del manual (la misma de `manual-nuevo-reclamo-y-mis-reclamos.spec.ts`), para
// responder a las fotos de prueba: así la captura de la gestión muestra cómo se ven las fotos del vecino.
const FOTO = readFileSync("e2e/foto-del-manual.jpg");

let datos: Datos;

test.beforeAll(() => {
  datos = JSON.parse(bandejaDePrueba("crear").trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) bandejaDePrueba("borrar", datos.usuarioId);
});

test.beforeEach(async ({ page }) => {
  // Las fotos de prueba apuntan a un almacenamiento que no existe: se responden con la foto de ejemplo.
  await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "image/jpeg", body: FOTO }),
  );
});

/** La dirección de los reclamos de prueba lleva el id del usuario: en la captura se muestra una común. */
async function direccionComun(page: Page) {
  await page.getByText(`Av. de prueba ${datos.usuarioId}`).evaluateAll((elementos) => {
    for (const elemento of elementos) elemento.textContent = elemento.textContent!.replace(/Av\. de prueba \S+/, "Av. San Martín 450");
  });
}

// Lo que el manual cita entre comillas y este test no comprueba:
// - "martin" y "San Martín" son un ejemplo de búsqueda, no textos de la pantalla;
// - "Dar de alta" solo aparece con una categoría o un área dada de baja, y este test no da de baja
//   nada, porque cambiaría lo que ven los demás. Lo comprueba `administracion.spec.ts`;
// - el aviso "Mientras tanto, otra persona cambió…" solo aparece si dos cambios se guardan en el
//   mismo instante, y desde la pantalla no se puede provocar siempre. Lo comprueba
//   `src/modules/gestion/actions.int.test.ts`;
// - "Sin dirección" y "No hay reclamos en la bandeja." dependen de los reclamos de la base, que
//   comparten todos los tests. Los comprueban `bandeja.spec.ts` y `src/modules/gestion/rules.test.ts`.
const AVISO_DE_CAMBIOS_CRUZADOS =
  "Mientras tanto, otra persona cambió el estado de este reclamo. Revisá el historial y, si hace falta, volvé a intentarlo.";
const TEXTOS_SIN_COMPROBAR_ACA = [
  "martin",
  "San Martín",
  "Dar de alta",
  AVISO_DE_CAMBIOS_CRUZADOS,
  "Sin dirección",
  "No hay reclamos en la bandeja.",
];

// Cada texto que el manual cita entre comillas tiene que estar, también entre comillas, en este
// archivo: es decir, en una de las comprobaciones de abajo. Así, un texto que se suma al manual
// obliga a comprobarlo en la pantalla. No cuenta lo que está dentro de las etiquetas `<img>`, ni lo
// que está en los comentarios de este archivo, que no comprueban nada.
test("cada texto que cita el manual se comprueba en este test", () => {
  const citados = [...manual().replace(/<img [^>]*>/g, "").matchAll(/"([^"\n]+)"/g)].map((m) => m[1]);
  const esteTest = readFileSync("e2e/manual-panel-municipal.spec.ts", "utf8").replace(/^\s*\/\/.*$/gm, "");
  const sinComprobar = citados.filter(
    (texto) => !TEXTOS_SIN_COMPROBAR_ACA.includes(texto) && !esteTest.includes(`"${texto}"`),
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

test.describe("Pantalla 8, Bandeja, con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("la tabla, los filtros y el buscador", async ({ page }, testInfo) => {
    // Solo los reclamos de prueba, así la captura no depende de lo que haya en la base.
    await page.goto(`/bandeja?buscar=${encodeURIComponent(datos.usuarioId)}`);

    await citadoYVisible(page, "Reclamos del área");
    await citadoYVisible(page, "Ordenados por cantidad de adhesiones.");
    // "Todos" y "Todas" son la primera opción de cada filtro.
    await expect(page.getByLabel("Estado").locator("option").first()).toHaveText("Todos");
    await expect(page.getByLabel("Categoría").locator("option").first()).toHaveText("Todas");
    expect(manual()).toContain('"Todos"');
    expect(manual()).toContain('"Todas"');
    await citadoYVisible(page, "Buscar:");
    for (const columna of ["Categoría", "Dirección", "Fecha", "Adhesiones", "Estado"]) {
      await expect(page.getByRole("columnheader", { name: columna })).toBeVisible();
      expect(manual()).toContain(`"${columna}"`);
    }
    await expect(page.getByRole("row", { name: new RegExp(`Reclamo ${datos.reclamos.conAdhesiones}\\b`) })).toBeVisible();
    await direccionComun(page);
    // En la captura, el buscador muestra el ejemplo del manual en lugar del id de los reclamos de prueba.
    await page.getByLabel("Buscar por dirección").evaluate((buscador) => {
      (buscador as HTMLInputElement).value = "martin";
    });
    await numerosFijos(page, { [datos.reclamos.conAdhesiones]: 131 });
    await fechasFijas(page);
    await capturar(page, testInfo, "bandeja");
  });

  test("sin reclamos que coincidan", async ({ page }) => {
    await page.goto("/bandeja?buscar=una-direccion-que-no-existe");

    await citadoYVisible(page, "No hay reclamos con estos filtros.");
  });
});

test.describe("Pantalla 8, Bandeja, con la sesión del administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("todas las áreas y el enlace a Administración", async ({ page }) => {
    await page.goto("/bandeja");

    await citadoYVisible(page, "Reclamos de todas las áreas");
    await expect(page.getByRole("columnheader", { name: "Área" })).toBeVisible();
    expect(manual()).toContain('"Área"');
    await expect(page.getByRole("link", { name: "Administración" })).toBeVisible();
    expect(manual()).toContain('"Administración"');
    // El administrador también llega al perfil desde la bandeja (#227).
    await expect(page.getByRole("navigation", { name: "Panel municipal" }).getByRole("link", { name: "Perfil" })).toBeVisible();
    expect(manual()).toContain('"Perfil"');
  });
});

test.describe("Pantalla 9, Gestión de reclamo", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("los datos del reclamo y el formulario Cambiar estado", async ({ page }, testInfo) => {
    await page.goto(`/bandeja/${datos.reclamos.conAdhesiones}`);

    await citadoYVisible(page, "← Bandeja");
    await citadoYVisible(page, "Descripción del vecino");
    await citadoYVisible(page, "Historial");
    await citadoYVisible(page, "Cambiar estado");
    await citadoYVisible(page, "Nuevo estado");
    await citadoYVisible(page, "Observación");
    await citadoYVisible(page, "Obligatoria para rechazar el reclamo.");
    await citadoYVisible(page, "Guardar cambio");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2 adhesiones");
    // Desde Recibido se puede pasar a En proceso, Resuelto o Rechazado.
    await expect(page.getByLabel("Nuevo estado").locator("option")).toHaveText(["En proceso", "Resuelto", "Rechazado"]);
    await direccionComun(page);
    // Que el mapa termine de cargar antes de la captura. Solo al sacarla: en GitHub Actions, el test no
    // depende de que respondan los mapas de OpenFreeMap.
    if (process.env.ACTUALIZAR_CAPTURAS) await page.waitForLoadState("networkidle");
    await numerosFijos(page, { [datos.reclamos.conAdhesiones]: 131 });
    await fechasFijas(page);
    await capturar(page, testInfo, "gestion");
  });

  test("el historial dice quién cambió el estado y su observación", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.sinAdhesiones}`);

    await expect(page.getByRole("list", { name: "Historial" })).toContainText("Se asignó cuadrilla");
    await citadoYVisible(page, "Este reclamo no tiene fotos.");
    await citadoYVisible(page, "El vecino no escribió una descripción.");
    // Desde En proceso solo se puede pasar a Resuelto o Rechazado.
    await expect(page.getByLabel("Nuevo estado").locator("option")).toHaveText(["Resuelto", "Rechazado"]);
  });

  test("rechazar sin escribir el motivo", async ({ page }) => {
    await page.goto(`/bandeja/${reclamoRecibido()}`);
    await page.getByLabel("Nuevo estado").selectOption({ label: "Rechazado" });
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await citadoYVisible(page, "Para rechazar el reclamo, escribí el motivo.");
  });

  test("si otra persona cambió el estado mientras tanto", async ({ page, context }) => {
    const id = reclamoRecibido();
    await page.goto(`/bandeja/${id}`);
    // En otra pestaña, el mismo reclamo pasa a En proceso.
    const otra = await context.newPage();
    await otra.goto(`/bandeja/${id}`);
    await otra.getByLabel("Nuevo estado").selectOption({ label: "En proceso" });
    await otra.getByRole("button", { name: "Guardar cambio" }).click();
    await expect(otra.getByText("El reclamo pasó a En proceso.")).toBeVisible();
    await otra.close();

    // La primera pestaña todavía ofrece los estados de Recibido: En proceso ya no corresponde.
    await page.getByLabel("Nuevo estado").selectOption({ label: "En proceso" });
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await citadoYVisible(page, "Elegí uno de los estados de la lista.");
  });

  test("guardar un cambio y llegar a un estado final", async ({ page }) => {
    await page.goto(`/bandeja/${reclamoRecibido()}`);
    await page.getByLabel("Nuevo estado").selectOption({ label: "En proceso" });
    await page.getByLabel("Observación").fill("Se asignó cuadrilla");
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await citadoYVisible(page, "El reclamo pasó a En proceso.");
    await expect(page.getByRole("list", { name: "Historial" })).toContainText("Se asignó cuadrilla");

    await page.getByLabel("Nuevo estado").selectOption({ label: "Resuelto" });
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await expect(page.getByText("El reclamo pasó a Resuelto.")).toBeVisible();
    await citadoYVisible(page, "Este reclamo ya está Resuelto: su estado no se puede cambiar.");
  });
});

test.describe("Pantalla 10, Administración", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("las tres secciones", async ({ page }, testInfo) => {
    await page.goto("/administracion/categorias");

    await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();
    const secciones = page.getByRole("navigation", { name: "Secciones de administración" });
    for (const seccion of ["Categorías", "Áreas", "Operadores"]) {
      await expect(secciones.getByRole("link", { name: seccion })).toBeVisible();
      expect(manual()).toContain(`"${seccion}"`);
    }
    await expect(page.getByRole("link", { name: "Bandeja", exact: true })).toBeVisible();
    expect(manual()).toContain('"Bandeja"');
    await citadoYVisible(page, "+ Nueva categoría");
    await citadoYVisible(page, "Área que la atiende");
    await citadoYVisible(page, "Editar");
    await citadoYVisible(page, "Dar de baja");
    await capturar(page, testInfo, "administracion-categorias");

    await secciones.getByRole("link", { name: "Áreas" }).click();
    await citadoYVisible(page, "+ Nueva área");
    await citadoYVisible(page, "Categorías que atiende");

    await secciones.getByRole("link", { name: "Operadores" }).click();
    await citadoYVisible(page, "+ Nuevo operador");
  });

  test("hacer operador a alguien", async ({ page }, testInfo) => {
    await page.goto("/administracion/operadores/nuevo");

    await citadoYVisible(page, "Correo del usuario");
    await citadoYVisible(
      page,
      "El correo con el que entra a RiojaReporta. Tiene que haber entrado al menos una vez con Google.",
    );
    await citadoYVisible(page, "Hacer operador");
    await capturar(page, testInfo, "nuevo-operador");

    // Con un correo que nadie registró: no cambia nada en la base.
    await page.getByLabel("Correo del usuario").fill("nadie-registrado@ejemplo.com");
    await page.getByLabel("Área").selectOption({ label: "Mantenimiento vial" });
    await page.getByRole("button", { name: "Hacer operador" }).click();
    await citadoYVisible(
      page,
      "No hay ningún usuario registrado con ese correo. Tiene que entrar una vez a RiojaReporta antes de hacerlo operador.",
    );
  });

  test("no se puede hacer operador a quien creó su cuenta con contraseña", async ({ page, browser }) => {
    // La vecina de los tests se registró con correo y contraseña, así que su correo no está verificado.
    const vecina = await browser.newContext({ storageState: ARCHIVO_SESION_VECINO });
    const perfil = await vecina.newPage();
    await perfil.goto("/perfil");
    const correo = await perfil.getByText(/^e2e-vecina-\d+@ejemplo\.com$/).textContent();
    await vecina.close();

    await page.goto("/administracion/operadores/nuevo");
    await page.getByLabel("Correo del usuario").fill(correo!);
    await page.getByLabel("Área").selectOption({ label: "Mantenimiento vial" });
    await page.getByRole("button", { name: "Hacer operador" }).click();

    await citadoYVisible(page, "Ese usuario no verificó su correo. Tiene que entrar con Google antes de hacerlo operador.");
  });
});

/** El correo de quien tiene la sesión de `archivo`, leído de su perfil. */
async function correoDeLaSesion(browser: Browser, archivo: string): Promise<string> {
  const contexto = await browser.newContext({ storageState: archivo });
  const perfil = await contexto.newPage();
  await perfil.goto("/perfil");
  const correo = await perfil.getByText(/^e2e-.+@ejemplo\.com$/).textContent();
  await contexto.close();
  return correo!;
}

test.describe("Pantalla 10, Administración, avisos al hacer operador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  // Con alguien que ya es operador o que es administrador, la app no cambia nada en la base.
  for (const [quien, archivo, aviso] of [
    ["ya es operador", ARCHIVO_SESION_OPERADOR, "Ese usuario ya es operador. Para cambiarle el área, usá Editar en la tabla."],
    ["es administrador", ARCHIVO_SESION_ADMINISTRADOR, "Ese usuario es administrador: no se puede hacer operador."],
  ] as const) {
    test(`con alguien que ${quien}`, async ({ page, browser }) => {
      const correo = await correoDeLaSesion(browser, archivo);
      await page.goto("/administracion/operadores/nuevo");
      await page.getByLabel("Correo del usuario").fill(correo);
      await page.getByLabel("Área").selectOption({ label: "Mantenimiento vial" });
      await page.getByRole("button", { name: "Hacer operador" }).click();

      await citadoYVisible(page, aviso);
    });
  }
});

test("el botón de Google que el manual le pide usar al personal", async ({ page }) => {
  await page.goto("/ingreso");

  await citadoYVisible(page, "Entrar con Google");
});
