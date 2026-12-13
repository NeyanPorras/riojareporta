import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Pantalla 3, Detalle de reclamo (M5): fotos, categoría, estado, dirección y cantidad de adhesiones,
// y el botón "Yo también" (M7). Usa los reclamos de prueba del mapa (ver `reclamos-de-prueba.ts`).
// Corre sin sesión, salvo los tests de adherir: el detalle es público, como el mapa.

type ReclamosDePrueba = { usuarioId: string; reclamos: { id: number; estado: string }[]; paraAdherir: number };

function reclamosDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

// PNG de 1 x 1 píxel, para responder a las fotos de prueba.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let datos: ReclamosDePrueba;
const reclamo = (estado: string) => datos.reclamos.find((r) => r.estado === estado)!.id;

test.beforeAll(() => {
  datos = JSON.parse(reclamosDePrueba("crear", String(test.info().parallelIndex)).trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) reclamosDePrueba("borrar", datos.usuarioId);
});

test.beforeEach(async ({ page }) => {
  // Las fotos de prueba apuntan a un almacenamiento que no existe: se responden con una imagen.
  await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "image/png", body: PNG }),
  );
});

/** El valor de un dato del detalle, por su nombre (por ejemplo, "Estado"). */
const dato = (page: Page, nombre: string) =>
  page.locator("dt", { hasText: new RegExp(`^${nombre}$`) }).locator("xpath=following-sibling::dd[1]");

test("muestra las fotos, la categoría, el estado, la dirección y las adhesiones", async ({ page }) => {
  const id = reclamo("recibido");
  await page.goto(`/reclamos/${id}`);

  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${id}` })).toBeVisible();
  const fotos = page.getByRole("list", { name: "Fotos del reclamo" }).getByRole("img");
  await expect(fotos).toHaveCount(2);
  await expect(fotos.first()).toHaveAccessibleName("Foto 1 de 2");
  await expect(fotos.first()).toHaveAttribute("src", `https://almacenamiento.e2e.test/fotos/${datos.usuarioId}/primera.jpg`);
  await expect(dato(page, "Categoría")).toHaveText("Bache");
  await expect(dato(page, "Estado")).toHaveText("Recibido");
  await expect(dato(page, "Dirección")).toHaveText("San Nicolás de Bari 500");
  await expect(dato(page, "Adhesiones")).toHaveText("1 vecino adhirió");
});

test("un reclamo sin fotos, dirección ni adhesiones lo dice", async ({ page }) => {
  await page.goto(`/reclamos/${reclamo("en_proceso")}`);

  await expect(page.getByText("Este reclamo no tiene fotos.")).toBeVisible();
  await expect(dato(page, "Estado")).toHaveText("En proceso");
  await expect(dato(page, "Dirección")).toHaveText("Sin dirección cargada");
  await expect(dato(page, "Adhesiones")).toHaveText("Todavía nadie adhirió");
});

test("un reclamo anulado no se muestra", async ({ page }) => {
  await page.goto(`/reclamos/${reclamo("anulado")}`);

  await expect(page.getByRole("heading", { name: "No encontramos ese reclamo" })).toBeVisible();
});

test("una dirección sin un número de reclamo válido muestra que no se encontró", async ({ page }) => {
  for (const valor of ["abc", "99999999999"]) {
    await page.goto(`/reclamos/${valor}`);
    await expect(page.getByRole("heading", { name: "No encontramos ese reclamo" })).toBeVisible();
  }
});

test("Volver al mapa lleva a la pantalla principal", async ({ page }) => {
  await page.goto(`/reclamos/${reclamo("recibido")}`);

  await page.getByRole("link", { name: "← Volver al mapa" }).click();

  await expect(page).toHaveURL(/\/$/);
});

test("sin sesión, invita a ingresar en lugar de mostrar el botón Yo también", async ({ page }) => {
  await page.goto(`/reclamos/${reclamo("recibido")}`);

  // Después de entrar vuelve a este reclamo (#157).
  await expect(page.getByRole("link", { name: "Ingresá" })).toHaveAttribute(
    "href",
    `/ingreso?volver=%2Freclamos%2F${reclamo("recibido")}`,
  );
  await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
});

test.describe("con la sesión de una vecina", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("al tocar Yo también, el contador sube y el botón queda marcado", async ({ page }) => {
    await page.goto(`/reclamos/${datos.paraAdherir}`);
    const boton = page.getByRole("button", { name: "Yo también" });
    await expect(boton).toHaveAttribute("aria-pressed", "false");
    await expect(dato(page, "Adhesiones")).toHaveText("Todavía nadie adhirió");

    await boton.click();

    await expect(boton).toHaveAttribute("aria-pressed", "true");
    await expect(boton).toBeDisabled();
    await expect(dato(page, "Adhesiones")).toHaveText("1 vecino adhirió");

    // La adhesión quedó guardada: al volver a abrir el detalle, el botón sigue marcado.
    await page.reload();
    await expect(page.getByRole("button", { name: "Yo también" })).toHaveAttribute("aria-pressed", "true");
    await expect(dato(page, "Adhesiones")).toHaveText("1 vecino adhirió");
  });

  test("en un reclamo resuelto no muestra el botón", async ({ page }) => {
    await page.goto(`/reclamos/${reclamo("resuelto")}`);

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
  });
});
