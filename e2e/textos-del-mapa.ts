import { expect, type Page } from "@playwright/test";

// Los textos que MapLibre pone en el mapa están en español (#158), en todas las pantallas con mapa.
//
// El botón que abre y cierra la atribución es un `<summary>`: Playwright no le da el rol `button`,
// así que se busca por su nombre accesible (`aria-label`), que es lo que lee un lector de pantalla.
// El `title` es lo que aparece al pasar el mouse. Cuando el mapa es ancho, el botón está oculto.
export async function comprobarTextosDelMapaEnEspanol(page: Page) {
  await expect(page.locator("canvas.maplibregl-canvas")).toHaveAttribute("aria-label", "Mapa");
  const atribucion = page.getByLabel("Mostrar u ocultar la atribución", { exact: true });
  await expect(atribucion).toHaveCount(1);
  await expect(atribucion).toHaveAttribute("title", "Mostrar u ocultar la atribución");
  await expect(page.locator("[aria-label='Toggle attribution'], [aria-label='Map']")).toHaveCount(0);
}
