import { expect, type Page } from "@playwright/test";
import { ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { foto, simularAlmacenamiento } from "./fotos-de-prueba";

// Recorrido del nuevo reclamo hasta el paso 3 (R7), para los tests de ese paso y de los siguientes.

/**
 * El mapa de fondo es de OpenFreeMap. Se reemplaza por un estilo vacío para que el test no
 * dependa de un servicio externo, como en `mapa.spec.ts`.
 */
export async function simularMapa(page: Page) {
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({ json: { version: 8, sources: {}, layers: [{ id: "fondo", type: "background" }] } }),
  );
}

/** Elige una categoría y sube una foto en el paso 2 (R6), sin subirla de verdad al almacenamiento. */
export async function irAlPaso3(page: Page, categoria = "Bache") {
  await simularAlmacenamiento(page);
  await page.goto("/reclamos/nuevo");
  await page.getByRole("button", { name: categoria }).click();
  await page.getByLabel("Elegir de la galería").setInputFiles(foto("bache.png"));
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Paso 3 de 5")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Ubicación" })).toBeVisible();
}
