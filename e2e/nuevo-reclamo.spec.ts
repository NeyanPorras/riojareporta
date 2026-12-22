import { expect, test, type Page } from "@playwright/test";
import { CATEGORIAS_INICIALES } from "@/shared/db/datos-iniciales";
import { foto, simularAlmacenamiento } from "./fotos-de-prueba";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR, sesionParaSubirFotos } from "./sesiones";

// Pantalla 4, Nuevo reclamo (en pasos). R5: paso 1, elegir la categoría. R6: paso 2, las fotos.

async function irAlPasoDeFotos(page: Page) {
  await page.goto("/reclamos/nuevo");
  await page.getByRole("button", { name: "Bache" }).click();
  await expect(page.getByText("Paso 2 de 5")).toBeVisible();
}

test.describe("con sesión de vecino", () => {
  // Los tests del paso 2 suben fotos: usan una de las vecinas que suben fotos, para no llegar al límite por día (#188).
  test.use({ storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)) });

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

// Solo un vecino puede hacer un reclamo: los demás vuelven a su pantalla principal, en lugar de llegar
// hasta las fotos y que la subida falle (#226).
for (const { quien, sesion, titulo } of [
  { quien: "un operador", sesion: ARCHIVO_SESION_OPERADOR, titulo: "Reclamos del área" },
  { quien: "un administrador", sesion: ARCHIVO_SESION_ADMINISTRADOR, titulo: "Reclamos de todas las áreas" },
]) {
  test.describe(`con la sesión de ${quien}`, () => {
    test.use({ storageState: sesion });

    test(`${quien} que abre el nuevo reclamo vuelve a la bandeja`, async ({ page }) => {
      await page.goto("/reclamos/nuevo");

      await expect(page).toHaveURL(/\/bandeja$/);
      await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Nuevo reclamo" })).toHaveCount(0);
    });
  });
}
