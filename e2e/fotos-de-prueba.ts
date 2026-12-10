import type { Page } from "@playwright/test";

// Fotos de prueba para los tests del nuevo reclamo: el paso 2 (R6) y los que tienen que pasarlo
// para llegar a los siguientes.

// PNG de 1 x 1 píxel: alcanza para que el navegador lo lea y lo comprima.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** Un archivo de foto para `setInputFiles`. */
export const foto = (nombre: string) => ({ name: nombre, mimeType: "image/png", buffer: PNG });

/**
 * Intercepta las subidas a las URLs firmadas (las reconoce por la firma), así el test no
 * sube nada al almacenamiento. Responde con `estado` y anota el tipo con que se subió cada foto.
 */
export async function simularAlmacenamiento(page: Page, estado = 200) {
  const tipos: string[] = [];
  await page.route(/X-Amz-Signature=/, async (ruta) => {
    if (ruta.request().method() !== "PUT") return ruta.fallback();
    tipos.push(ruta.request().headers()["content-type"]);
    await ruta.fulfill({ status: estado, body: "" });
  });
  return tipos;
}
