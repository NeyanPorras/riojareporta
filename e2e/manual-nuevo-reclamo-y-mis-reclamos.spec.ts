import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { simularAlmacenamiento } from "./fotos-de-prueba";
import { seccionDelManual } from "./manual-de-prueba";
import { borrarVecinas, crearVecina, type Vecina } from "./recorrido-de-prueba";

// Manual de usuario, sección "Nuevo reclamo y Mis reclamos" (C5): `docs/manual/nuevo-reclamo-y-mis-reclamos.md`.
//
// Recorre las pantallas 4, 5 y 6 en el estado que muestra cada captura del manual, y comprueba que
// cada texto que el manual cita entre comillas esté en el manual y en la pantalla. Así, si cambia un
// botón o un aviso, el test falla hasta que el manual se actualice. Con `ACTUALIZAR_CAPTURAS=1`, el
// proyecto `celular` además guarda las capturas (ver `docs/manual/README.md` y `manual-de-prueba.ts`).
//
// No envía ningún reclamo ni anula ninguno: eso ya lo prueban `crear-y-ver-mi-reclamo.spec.ts` y
// `mis-reclamos.spec.ts`. Así los datos de prueba quedan iguales para todos los tests de este archivo.

const { citadoYVisible, capturar, capturasExisten, manual } = seccionDelManual("nuevo-reclamo-y-mis-reclamos.md");

/** Foto de ejemplo para las capturas: un bache dibujado, no una foto de verdad. */
const FOTO = { name: "bache.jpg", mimeType: "image/jpeg", buffer: readFileSync("e2e/foto-del-manual.jpg") };

/**
 * El mapa de fondo es de OpenFreeMap. Como en los demás tests, se reemplaza por un estilo sin calles,
 * para no depender de un servicio externo. Al sacar las capturas no se reemplaza, para que muestren
 * el mapa de verdad, con sus calles (ver `abrir`).
 */
async function simularMapa(page: Page) {
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: "fondo", type: "background", paint: { "background-color": "#eceee8" } }] },
    }),
  );
}

/** Para las líneas del historial, que el manual muestra como código (`…`) porque llevan sus propias comillas. */
async function lineaDelHistorial(page: Page, linea: string) {
  expect(manual(), `el manual muestra \`${linea}\``).toContain(`\`${linea}\``);
  await expect(page.getByRole("list", { name: "Historial" }).getByText(linea, { exact: true })).toBeVisible();
}

/**
 * Los números de los reclamos de prueba cambian en cada corrida. Para que las capturas no cambien cada
 * vez que se vuelven a sacar, muestran números fijos, como el ejemplo del manual (el reclamo 131).
 * Solo cambia el texto de la página, y solo cuando se sacan las capturas.
 */
async function numerosFijos(page: Page, numeros: Record<string, number>) {
  if (!process.env.ACTUALIZAR_CAPTURAS) return;
  await page.evaluate((reemplazos) => {
    // React deja el número en un texto aparte ("Reclamo ", "4980", " · "...), así que se cambian
    // los textos que son solo un número de reclamo, y dentro de un texto, "reclamo <número>".
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      const texto = nodo.textContent!;
      if (texto.trim() in reemplazos) nodo.textContent = texto.replace(texto.trim(), String(reemplazos[texto.trim()]));
      else nodo.textContent = texto.replace(/(reclamo )(\d+)/gi, (todo, antes, id) => (id in reemplazos ? `${antes}${reemplazos[id]}` : todo));
    }
  }, numeros);
}

/**
 * Antes de una captura con el mapa: que carguen sus calles y que termine de moverse hasta el pin.
 * Solo al sacar las capturas; si no, el test no espera.
 */
async function mapaListoParaLaCaptura(page: Page) {
  if (!process.env.ACTUALIZAR_CAPTURAS) return;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
}

/**
 * Un lugar para cada proceso de los tests, lejos de los que usan los demás archivos (al norte y al
 * oeste de la plaza) y dentro de la ciudad (#151), así ningún reclamo de prueba aparece como cercano
 * donde no se lo espera. `desplazamiento` separa los lugares de los tests de este archivo.
 */
function lugarDelProceso(desplazamiento = 0) {
  const indice = test.info().parallelIndex;
  return {
    latitude: -29.395 - (indice % 4) * 0.005 - desplazamiento,
    longitude: -66.92 + Math.floor(indice / 4) * 0.005,
  };
}

test("cada captura que muestra el manual existe", () => {
  capturasExisten();
});

test.describe("Pantalla 4, Nuevo reclamo", () => {
  test.use({ permissions: ["geolocation"] });

  // Una vecina propia: la app limita las fotos que sube cada vecino por día (#182), y así este test
  // no gasta las de la vecina que comparten los demás.
  let vecina: Vecina;
  test.beforeAll(() => {
    vecina = crearVecina();
  });
  test.afterAll(() => borrarVecinas(vecina));

  async function abrir(page: Page, context: BrowserContext, baseURL: string | undefined) {
    await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
    if (!process.env.ACTUALIZAR_CAPTURAS) await simularMapa(page);
    await simularAlmacenamiento(page);
  }

  test("los cinco pasos", async ({ page, context, baseURL }, testInfo) => {
    await context.setGeolocation(lugarDelProceso(0.0025));
    await abrir(page, context, baseURL);

    // Desde el mapa.
    await page.goto("/");
    await citadoYVisible(page, "+ Nuevo reclamo");
    await page.getByRole("link", { name: "+ Nuevo reclamo" }).click();

    // Paso 1, Categoría.
    await expect(page.getByText("Paso 1 de 5")).toBeAttached();
    await citadoYVisible(page, "¿Qué querés reportar?");
    for (const categoria of ["Bache", "Alumbrado", "Basural", "Poda"]) await citadoYVisible(page, categoria);
    expect(manual()).toContain("1/5");
    await expect(page.getByText("1/5", { exact: true })).toBeVisible();
    await capturar(page, testInfo, "nuevo-reclamo-categoria");
    await page.getByRole("button", { name: "Bache" }).click();

    // Paso 2, Fotos.
    await expect(page.getByText("Paso 2 de 5")).toBeAttached();
    await citadoYVisible(page, "Sacar foto");
    await citadoYVisible(page, "Elegir de la galería");
    await citadoYVisible(page, "Agregá al menos una foto del problema.");
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Quitar foto 1" })).toBeVisible();
    await citadoYVisible(page, "1 de 3 fotos");
    await capturar(page, testInfo, "nuevo-reclamo-fotos");
    await citadoYVisible(page, "Siguiente");
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 3, Ubicación.
    await expect(page.getByText("Paso 3 de 5")).toBeAttached();
    await citadoYVisible(page, "Ubicación tomada por GPS. Mové el pin si hace falta.");
    await expect(page.getByRole("button", { name: "Ubicación del problema. Movela con las flechas del teclado." })).toBeVisible();
    await mapaListoParaLaCaptura(page);
    await capturar(page, testInfo, "nuevo-reclamo-ubicacion");
    // Tocar el mapa mueve el pin; "Usar mi ubicación" lo vuelve a poner donde dice el GPS.
    const mapa = page.getByRole("region", { name: /Mapa para marcar dónde está el problema/ });
    const caja = (await mapa.boundingBox())!;
    await page.mouse.click(caja.x + caja.width / 4, caja.y + caja.height / 4);
    await citadoYVisible(page, "Ubicación marcada en el mapa. Podés moverla si hace falta.");
    await citadoYVisible(page, "Usar mi ubicación");
    await page.getByRole("button", { name: "Usar mi ubicación" }).click();
    await expect(page.getByRole("status")).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 4, Descripción.
    await expect(page.getByText("Paso 4 de 5")).toBeAttached();
    await citadoYVisible(page, "Descripción (opcional)");
    await citadoYVisible(page, "Dirección o referencia (opcional)");
    await page.getByLabel("Descripción (opcional)").fill("Pozo grande frente a la escuela.");
    await page.getByLabel("Dirección o referencia (opcional)").fill("Av. Ortiz de Ocampo y Bolívar");
    await capturar(page, testInfo, "nuevo-reclamo-descripcion");
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 5, Confirmar.
    await expect(page.getByText("Paso 5 de 5")).toBeAttached();
    await citadoYVisible(page, "Revisá tu reclamo");
    await expect(page.getByText("Pozo grande frente a la escuela.")).toBeVisible();
    await citadoYVisible(page, "Enviar reclamo");
    await capturar(page, testInfo, "nuevo-reclamo-confirmar");

    // La flecha de arriba vuelve al paso anterior, con lo que se había cargado.
    await page.getByRole("button", { name: "Volver" }).click();
    await expect(page.getByText("Paso 4 de 5")).toBeAttached();
    await expect(page.getByLabel("Descripción (opcional)")).toHaveValue("Pozo grande frente a la escuela.");
  });

  test("sin descripción ni dirección, el resumen lo dice", async ({ page, context, baseURL }) => {
    await context.setGeolocation(lugarDelProceso(0.0025));
    await abrir(page, context, baseURL);
    await page.goto("/reclamos/nuevo");
    await page.getByRole("button", { name: "Poda" }).click();
    await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByRole("status")).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.getByRole("button", { name: "Siguiente" }).click();

    await citadoYVisible(page, "Sin dirección: queda el lugar que marcaste en el mapa.");
    await citadoYVisible(page, "Sin descripción.");
  });

  test("los avisos de la ubicación", async ({ page, context, baseURL }) => {
    await abrir(page, context, baseURL);

    // El GPS ubica al vecino en Chilecito, fuera de la ciudad (#151).
    await context.setGeolocation({ latitude: -29.1619, longitude: -67.4975 });
    await page.goto("/reclamos/nuevo");
    await page.getByRole("button", { name: "Bache" }).click();
    await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await citadoYVisible(page, "Tu ubicación está fuera de la ciudad de La Rioja. Tocá el mapa donde está el problema.");
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  test("el pin no sale de la ciudad", async ({ page, context, baseURL }) => {
    await abrir(page, context, baseURL);
    // Cerca del límite sur de la ciudad, como en `nuevo-reclamo-ubicacion.spec.ts`.
    await context.setGeolocation({ latitude: -29.4805, longitude: -66.8558 });
    await page.goto("/reclamos/nuevo");
    await page.getByRole("button", { name: "Bache" }).click();
    await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByRole("status")).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");

    // Cada flecha corre el pin 5 m: con 20 hacia el sur, pasaría el límite.
    await page.getByRole("button", { name: "Ubicación del problema. Movela con las flechas del teclado." }).focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowDown");
    await citadoYVisible(page, "Ese lugar está fuera de la ciudad de La Rioja. Marcá un lugar dentro de la ciudad.");
  });

  test("si el GPS no responde", async ({ page, context, baseURL }) => {
    await abrir(page, context, baseURL);
    // El navegador no consigue la ubicación (código 2, POSITION_UNAVAILABLE), por ejemplo sin señal.
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_exito, error) =>
        error?.({ code: 2, message: "Sin señal", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError);
    });
    await page.goto("/reclamos/nuevo");
    await page.getByRole("button", { name: "Bache" }).click();
    await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await citadoYVisible(page, "No se pudo obtener tu ubicación. Tocá el mapa donde está el problema.");
  });

  test.describe("sin permiso para usar la ubicación", () => {
    test.use({ permissions: [] });

    test("pide marcar el lugar en el mapa", async ({ page, context, baseURL }) => {
      await abrir(page, context, baseURL);
      await page.goto("/reclamos/nuevo");
      await page.getByRole("button", { name: "Bache" }).click();
      await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
      await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
      await page.getByRole("button", { name: "Siguiente" }).click();

      await citadoYVisible(page, "No tenemos permiso para usar tu ubicación. Tocá el mapa donde está el problema.");
    });
  });

  test.describe("con un reclamo igual cerca", () => {
    let cercano: { usuarioId: string; id: number };
    let lugar: { latitude: number; longitude: number };

    test.beforeAll(() => {
      lugar = lugarDelProceso();
      // Unos 20 m al norte: 0,00018 grados de latitud son unos 20 m.
      cercano = JSON.parse(
        execFileSync(
          process.execPath,
          ["--import", "tsx", "e2e/reclamo-cercano-de-prueba.ts", "crear", String(lugar.longitude), String(lugar.latitude + 0.00018)],
          { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
        )
          .trim()
          .split("\n")
          .at(-1)!,
      );
    });

    test.afterAll(() => {
      if (cercano) {
        execFileSync(process.execPath, ["--import", "tsx", "e2e/reclamo-cercano-de-prueba.ts", "borrar", cercano.usuarioId], {
          stdio: "inherit",
        });
      }
    });

    test("avisa en el paso 3", async ({ page, context, baseURL }, testInfo) => {
      await context.setGeolocation(lugar);
      await abrir(page, context, baseURL);
      await page.goto("/reclamos/nuevo");
      await page.getByRole("button", { name: "Bache" }).click();
      await page.getByLabel("Elegir de la galería").setInputFiles(FOTO);
      await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
      await page.getByRole("button", { name: "Siguiente" }).click();

      const aviso = page.getByRole("main").getByRole("alert");
      await expect(aviso).toContainText(/Ya hay un reclamo de bache a (19|20|21) m\./);
      expect(manual()).toContain('"Ya hay un reclamo de bache a 20 m."');
      await citadoYVisible(page, "Ver y adherir");
      await citadoYVisible(page, "Es otro, continuar");
      await mapaListoParaLaCaptura(page);
      await capturar(page, testInfo, "nuevo-reclamo-cercano");
    });
  });
});

// Pantallas 5 y 6, con los datos de `mis-reclamos-de-prueba.ts`: una vecina con un reclamo en cada
// estado, y otra sin reclamos.

type Cookie = { name: string; value: string };
type DatosDePrueba = {
  usuarios: string[];
  cookieConReclamos: Cookie;
  cookieSinReclamos: Cookie;
  reclamos: { recibido: number; enProceso: number; resuelto: number; anulado: number };
};

function misReclamosDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/mis-reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

test.describe("Pantallas 5 y 6, Mis reclamos y Detalle de mi reclamo", () => {
  let datos: DatosDePrueba;

  test.beforeAll(() => {
    // Los datos son la última línea: antes puede haber avisos de Better Auth.
    datos = JSON.parse(misReclamosDePrueba("crear").trim().split("\n").at(-1)!);
  });

  test.afterAll(() => {
    if (datos) misReclamosDePrueba("borrar", ...datos.usuarios);
  });

  async function ingresar(page: Page, context: BrowserContext, baseURL: string | undefined, cookie = datos.cookieConReclamos) {
    // La foto del reclamo en Recibido está en un almacenamiento de prueba: se responde con la de ejemplo.
    await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
      ruta.fulfill({ status: 200, contentType: "image/jpeg", body: FOTO.buffer }),
    );
    await context.addCookies([{ ...cookie, url: baseURL! }]);
  }

  test("la lista de Mis reclamos", async ({ page, context, baseURL }, testInfo) => {
    await ingresar(page, context, baseURL);
    await page.goto("/");
    // Se llega con la pestaña de abajo.
    await page.getByRole("navigation").getByRole("link", { name: "Mis reclamos" }).click();
    await expect(page).toHaveURL(/\/mis-reclamos$/);

    await citadoYVisible(page, "Mis reclamos");
    for (const estado of ["Recibido", "En proceso", "Resuelto", "Anulado"]) await citadoYVisible(page, estado);
    // Los datos de prueba no tienen un reclamo rechazado (lo rechaza un operador). La lista toma el
    // nombre de cada estado de `NOMBRE_DEL_ESTADO`, así que basta con que el manual cite el mismo.
    expect(manual()).toContain(`"${NOMBRE_DEL_ESTADO.rechazado}"`);
    // Que la miniatura termine de cargar antes de la captura.
    await expect.poll(() => page.locator("main img").first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const { recibido, enProceso, resuelto, anulado } = datos.reclamos;
    await numerosFijos(page, { [recibido]: 131, [enProceso]: 128, [resuelto]: 117, [anulado]: 109 });
    await capturar(page, testInfo, "mis-reclamos");
  });

  test("sin reclamos", async ({ page, context, baseURL }) => {
    await ingresar(page, context, baseURL, datos.cookieSinReclamos);
    await page.goto("/mis-reclamos");

    await citadoYVisible(page, "Todavía no hiciste ningún reclamo.");
    await citadoYVisible(page, "+ Nuevo reclamo");
  });

  test("el detalle de un reclamo en Recibido, con Anular reclamo", async ({ page, context, baseURL }, testInfo) => {
    const { recibido } = datos.reclamos;
    await ingresar(page, context, baseURL);
    await page.goto("/mis-reclamos");
    await page.getByRole("link", { name: new RegExp(`Reclamo ${recibido} `) }).click();

    await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${recibido}` })).toBeVisible();
    for (const dato of ["Categoría", "Estado", "Dirección", "Descripción", "Fecha", "Adhesiones", "Historial"]) {
      await citadoYVisible(page, dato);
    }
    await lineaDelHistorial(page, "Recibido · 12/03/2026 10:41");
    await citadoYVisible(page, "Todavía nadie adhirió");
    await citadoYVisible(page, "← Mis reclamos");
    await citadoYVisible(page, "Anular reclamo");
    await expect
      .poll(() => page.getByRole("img", { name: "Foto 1 de 1" }).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    await numerosFijos(page, { [recibido]: 131 });
    await capturar(page, testInfo, "mi-reclamo");

    // Anular pide confirmación. "Cancelar" no anula: el test no confirma, para no cambiar los datos
    // que usan los demás tests (anular lo prueba `mis-reclamos.spec.ts`).
    await page.getByRole("button", { name: "Anular reclamo" }).click();
    await expect(page.getByText(`¿Anular el reclamo ${recibido}? No se puede deshacer.`)).toBeVisible();
    expect(manual()).toContain('"¿Anular el reclamo 131? No se puede deshacer."');
    await citadoYVisible(page, "Sí, anular");
    await citadoYVisible(page, "Cancelar");
    await page.getByRole("button", { name: "Anular reclamo" }).waitFor({ state: "detached" });
    await page.getByText(`¿Anular el reclamo ${recibido}? No se puede deshacer.`).scrollIntoViewIfNeeded();
    await numerosFijos(page, { [recibido]: 131 });
    await capturar(page, testInfo, "mi-reclamo-anular");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("button", { name: "Anular reclamo" })).toBeVisible();
    await expect(page.locator("dl")).toContainText("EstadoRecibido");
  });

  test("el historial de un reclamo en proceso, con la observación del operador", async ({ page, context, baseURL }, testInfo) => {
    const { enProceso } = datos.reclamos;
    await ingresar(page, context, baseURL);
    await page.goto(`/mis-reclamos/${enProceso}`);

    await lineaDelHistorial(page, "Recibido · 02/03/2026 10:00");
    await lineaDelHistorial(page, 'En proceso · 03/03/2026 09:12 · "Se asignó cuadrilla"');
    await expect(page.getByRole("button", { name: "Anular reclamo" })).toHaveCount(0);
    // Solo el historial: este reclamo de prueba no tiene fotos, y los que se hacen desde la app siempre tienen.
    await capturar(page, testInfo, "mi-reclamo-en-proceso", page.locator("section", { has: page.getByRole("heading", { name: "Historial" }) }));
  });

  test("un reclamo anulado", async ({ page, context, baseURL }) => {
    await ingresar(page, context, baseURL);
    await page.goto(`/mis-reclamos/${datos.reclamos.anulado}`);

    await lineaDelHistorial(page, "Anulado · 11/02/2026 11:30");
    await expect(page.getByRole("button", { name: "Anular reclamo" })).toHaveCount(0);
  });
});
