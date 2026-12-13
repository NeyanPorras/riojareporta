import { execFileSync } from "node:child_process";
import { expect, type Locator, type Page } from "@playwright/test";
import { DIRECCION_ALMACENAMIENTO } from "./almacenamiento-de-prueba-direccion";
import { foto } from "./fotos-de-prueba";
import { simularMapa } from "./nuevo-reclamo-de-prueba";

// Lo que comparten los recorridos completos (C1, C2 y C3): los vecinos que se registran para el test y
// la creación de un reclamo desde la pantalla 4, Nuevo reclamo (R5 a R8).
//
// La foto se sube de verdad, pero al almacenamiento de prueba (`almacenamiento-de-prueba.ts`), que la
// guarda en memoria; ahí la busca `crearReclamo`, como en el bucket real. La ubicación la da el GPS
// simulado del navegador (`geolocation` en `test.use`).

export type Vecina = { id: string; cookie: { name: string; value: string } };

function vecinaDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/vecina-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

/** Registra un vecino nuevo, sin reclamos, y devuelve su id y la cookie de su sesión. */
export function crearVecina(): Vecina {
  // Los datos son la última línea: antes puede haber avisos de Better Auth.
  return JSON.parse(vecinaDePrueba("crear").trim().split("\n").at(-1)!);
}

/** Borra los vecinos con sus reclamos y sus adhesiones. */
export function borrarVecinas(...vecinas: (Vecina | undefined)[]) {
  const ids = vecinas.filter((v) => v !== undefined).map((v) => v.id);
  if (ids.length > 0) vecinaDePrueba("borrar", ...ids);
}

/** Que la foto se haya descargado del almacenamiento, no solo que esté la etiqueta `img`. */
export async function esperarQueCargue(imagen: Locator) {
  await imagen.scrollIntoViewIfNeeded();
  await expect.poll(() => imagen.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

/**
 * Crea un reclamo de Bache desde la pantalla, con una foto, la ubicación del GPS, la descripción y la
 * dirección, y devuelve su número. Termina en el detalle público del reclamo nuevo, que es donde la
 * app lleva al vecino después de enviarlo. La página tiene que tener la sesión del vecino.
 */
export async function crearReclamoDesdeLaPantalla(
  page: Page,
  { descripcion, direccion }: { descripcion: string; direccion: string },
): Promise<number> {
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
  await page.getByLabel("Descripción (opcional)").fill(descripcion);
  await page.getByLabel("Dirección o referencia (opcional)").fill(direccion);
  await page.getByRole("button", { name: "Siguiente" }).click();

  await expect(page.getByText("Paso 5 de 5")).toBeVisible();
  await page.getByRole("button", { name: "Enviar reclamo" }).click();

  await expect(page).toHaveURL(/\/reclamos\/\d+$/);
  const id = Number(new URL(page.url()).pathname.split("/").at(-1));
  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${id}` })).toBeVisible();
  return id;
}
