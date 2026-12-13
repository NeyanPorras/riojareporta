import { execFileSync } from "node:child_process";
import { expect, test, type Locator } from "@playwright/test";
import { DIRECCION_ALMACENAMIENTO } from "./almacenamiento-de-prueba-direccion";
import { foto } from "./fotos-de-prueba";
import { simularMapa } from "./nuevo-reclamo-de-prueba";

// C1: el recorrido completo del vecino. Crea un reclamo desde la pantalla 4, Nuevo reclamo (R5 a R8),
// con una foto, la ubicación del GPS, la descripción y la dirección, y lo encuentra en la pantalla 5,
// Mis reclamos (R9), y en la pantalla 6, Detalle de mi reclamo (R10).
//
// Es el único test que crea un reclamo desde la pantalla. La foto se sube de verdad, pero al
// almacenamiento de prueba (`almacenamiento-de-prueba.ts`), que la guarda en memoria; ahí la busca
// `crearReclamo`, como en el bucket real. La ubicación la da el GPS simulado del navegador.

type Vecina = { id: string; cookie: { name: string; value: string } };

function vecinaDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/vecina-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

// A más de 30 metros de los lugares que usan los demás tests: el reclamo nuevo no les aparece como
// cercano (`RADIO_DE_CERCANIA`) mientras corren a la vez.
const LUGAR = { latitude: -29.43, longitude: -66.87 };

test.use({ geolocation: LUGAR, permissions: ["geolocation"] });

let vecina: Vecina;

test.beforeAll(() => {
  // Los datos son la última línea: antes puede haber avisos de Better Auth.
  vecina = JSON.parse(vecinaDePrueba("crear").trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (vecina) vecinaDePrueba("borrar", vecina.id);
});

/** La fecha de hoy como la muestra la app, en la hora de La Rioja. */
const hoy = () =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/La_Rioja",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

/** Que la foto se haya descargado del almacenamiento, no solo que esté la etiqueta `img`. */
async function esperarQueCargue(imagen: Locator) {
  await imagen.scrollIntoViewIfNeeded();
  await expect.poll(() => imagen.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

test("un vecino crea un reclamo con foto y ubicación, y lo ve en Mis reclamos y en su detalle", async ({ page, context, baseURL }) => {
  await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
  await simularMapa(page);
  // Si Playwright usa un `npm run dev` que ya estaba abierto, ese servidor firma las subidas para el
  // bucket de su `.env`: se cortan, para no subir nada ahí (ver docs/pruebas.md).
  await page.route(/X-Amz-Signature=/, (ruta) =>
    ruta.request().url().startsWith(DIRECCION_ALMACENAMIENTO) ? ruta.fallback() : ruta.abort(),
  );

  await page.goto("/reclamos/nuevo");
  await page.getByRole("button", { name: "Bache" }).click();

  await expect(page.getByText("Paso 2 de 5")).toBeVisible();
  const subida = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().startsWith(DIRECCION_ALMACENAMIENTO));
  await page.getByLabel("Elegir de la galería").setInputFiles(foto("bache.png"));
  expect((await subida).ok()).toBe(true);
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 3 de 5")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 4 de 5")).toBeVisible();
  await page.getByLabel("Descripción (opcional)").fill("Pozo grande frente a la escuela");
  await page.getByLabel("Dirección o referencia (opcional)").fill("Av. Ortiz de Ocampo y Bolívar");
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 5 de 5")).toBeVisible();
  await page.getByRole("button", { name: "Enviar reclamo" }).click();

  // Al crearlo, la app abre el detalle público del reclamo nuevo.
  await expect(page).toHaveURL(/\/reclamos\/\d+$/);
  const id = Number(new URL(page.url()).pathname.split("/").at(-1));
  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${id}` })).toBeVisible();
  await expect(page.locator("dl")).toContainText("EstadoRecibido");
  await esperarQueCargue(page.getByRole("img", { name: "Foto 1 de 1" }));

  await page.goto("/mis-reclamos");
  const filas = page.getByRole("list", { name: "Mis reclamos" }).getByRole("listitem");
  await expect(filas).toHaveText([`BacheReclamo ${id} · ${hoy()}Recibido`]);
  await filas.getByRole("link").click();

  await expect(page).toHaveURL(new RegExp(`/mis-reclamos/${id}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${id}` })).toBeVisible();
  const datos = page.locator("dl");
  await expect(datos).toContainText("CategoríaBache");
  await expect(datos).toContainText("EstadoRecibido");
  await expect(datos).toContainText("DirecciónAv. Ortiz de Ocampo y Bolívar");
  await expect(datos).toContainText("DescripciónPozo grande frente a la escuela");
  await expect(datos).toContainText(`Fecha${hoy()}`);
  await expect(page.getByRole("list", { name: "Historial" }).getByRole("listitem")).toHaveText([/^Recibido · /]);
  await esperarQueCargue(page.getByRole("img", { name: "Foto 1 de 1" }));
});
