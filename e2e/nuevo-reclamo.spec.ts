import { expect, test, type Page } from "@playwright/test";
import { CATEGORIAS_INICIALES } from "@/shared/db/datos-iniciales";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla 4, Nuevo reclamo (en pasos). R5: paso 1, elegir la categoría. R6: paso 2, las fotos.

// PNG de 1 x 1 píxel: alcanza para que el navegador lo lea y lo comprima.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const foto = (nombre: string) => ({ name: nombre, mimeType: "image/png", buffer: PNG });

/**
 * Intercepta las subidas a las URLs firmadas (las reconoce por la firma), así el test no
 * sube nada al almacenamiento. Responde con `estado` y anota el tipo con que se subió cada foto.
 */
async function simularAlmacenamiento(page: Page, estado = 200) {
  const tipos: string[] = [];
  await page.route(/X-Amz-Signature=/, async (ruta) => {
    if (ruta.request().method() !== "PUT") return ruta.fallback();
    tipos.push(ruta.request().headers()["content-type"]);
    await ruta.fulfill({ status: estado, body: "" });
  });
  return tipos;
}

async function irAlPasoDeFotos(page: Page) {
  await page.goto("/reclamos/nuevo");
  await page.getByRole("button", { name: "Bache" }).click();
  await expect(page.getByText("Paso 2 de 5")).toBeVisible();
}

test.describe("con sesión de vecino", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("el paso 1 muestra la barra, el avance y una opción por categoría", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await expect(page).toHaveTitle("Nuevo reclamo · RiojaReporta");
    await expect(page.getByRole("link", { name: "Volver" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Nuevo reclamo" })).toBeVisible();
    await expect(page.getByText("Paso 1 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "¿Qué querés reportar?" })).toBeVisible();
    const opciones = page.getByRole("group", { name: "Categorías" }).getByRole("button");
    await expect(opciones).toHaveText(CATEGORIAS_INICIALES.map((c) => c.nombre));
  });

  test("al elegir una categoría pasa al paso 2, y al volver queda marcada", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await page.getByRole("button", { name: "Alumbrado" }).click();

    await expect(page.getByText("Paso 2 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Fotos (mínimo 1, máximo 3)" })).toBeVisible();

    await page.getByRole("button", { name: "Volver" }).click();

    await expect(page.getByText("Paso 1 de 5")).toBeVisible();
    await expect(page.getByRole("button", { name: "Alumbrado" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Bache" })).toHaveAttribute("aria-pressed", "false");
  });

  test("en el paso 2, sin fotos no se puede seguir", async ({ page }) => {
    await irAlPasoDeFotos(page);

    await expect(page.getByText("0 de 3 fotos")).toBeVisible();
    await expect(page.getByText("Agregá al menos una foto del problema.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  test("en el paso 2, la foto elegida se comprime, se sube y deja seguir al paso 3", async ({ page }) => {
    const tipos = await simularAlmacenamiento(page);
    await irAlPasoDeFotos(page);

    await page.getByLabel("Elegir de la galería").setInputFiles(foto("bache.png"));

    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
    await expect(page.getByText("1 de 3 fotos")).toBeVisible();
    // Se subió la versión comprimida, que siempre es JPG (R3).
    expect(tipos).toEqual(["image/jpeg"]);

    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByText("Paso 3 de 5")).toBeVisible();

    // Al volver, la foto sigue cargada.
    await page.getByRole("button", { name: "Volver" }).click();
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
  });

  test("en el paso 2, se pueden subir hasta 3 fotos y después no se ofrecen más", async ({ page }) => {
    await simularAlmacenamiento(page);
    await irAlPasoDeFotos(page);

    await page.getByLabel("Elegir de la galería").setInputFiles([foto("a.png"), foto("b.png"), foto("c.png")]);

    await expect(page.getByRole("list", { name: "Fotos del reclamo" }).getByRole("img")).toHaveCount(3);
    await expect(page.getByLabel("Elegir de la galería")).toHaveCount(0);
    await expect(page.getByLabel("Sacar foto")).toHaveCount(0);
  });

  test("en el paso 2, no deja pasar de 3 fotos", async ({ page }) => {
    const tipos = await simularAlmacenamiento(page);
    await irAlPasoDeFotos(page);

    await page.getByLabel("Elegir de la galería").setInputFiles(["a", "b", "c", "d"].map((n) => foto(`${n}.png`)));

    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Podés subir como máximo 3 fotos.");
    expect(tipos).toEqual([]);
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  test("en el paso 2, se puede quitar una foto", async ({ page }) => {
    await simularAlmacenamiento(page);
    await irAlPasoDeFotos(page);
    await page.getByLabel("Elegir de la galería").setInputFiles(foto("a.png"));
    await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();

    await page.getByRole("button", { name: "Quitar foto 1" }).click();

    await expect(page.getByRole("img", { name: "Foto 1" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  test("en el paso 2, si la subida falla, avisa y no agrega la foto", async ({ page }) => {
    await simularAlmacenamiento(page, 403);
    await irAlPasoDeFotos(page);

    await page.getByLabel("Elegir de la galería").setInputFiles(foto("a.png"));

    await expect(page.getByRole("main").getByRole("alert")).toHaveText("No se pudo subir la foto 1. Revisá la conexión y probá de nuevo.");
    await expect(page.getByRole("img", { name: "Foto 1" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  test("en el paso 2, un archivo que no es una imagen no se sube", async ({ page }) => {
    const tipos = await simularAlmacenamiento(page);
    await irAlPasoDeFotos(page);

    await page
      .getByLabel("Elegir de la galería")
      .setInputFiles({ name: "documento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });

    await expect(page.getByRole("main").getByRole("alert")).toHaveText("No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP.");
    expect(tipos).toEqual([]);
  });

  test("en el paso 1, Volver lleva al inicio", async ({ page }) => {
    await page.goto("/reclamos/nuevo");

    await page.getByRole("link", { name: "Volver" }).click();

    await expect(page).toHaveURL(/\/$/);
  });
});

test("sin sesión, lleva a la pantalla de ingreso", async ({ page }) => {
  await page.goto("/reclamos/nuevo");

  await expect(page).toHaveURL(/\/ingreso$/);
});
