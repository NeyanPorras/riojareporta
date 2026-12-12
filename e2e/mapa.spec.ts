import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { AVISO_SIN_MAPA, ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { esperarQueNoSeSuperpongan } from "./superposicion";

// Pantalla 2, Mapa (M3): cada reclamo aparece como un pin y tocarlo abre su detalle. También, el
// nombre del mapa para un lector de pantalla y el aviso si no se puede cargar (#106).
// Los reclamos se crean en la base antes de los tests y se borran al final (ver `reclamos-de-prueba.ts`).

type ReclamosDePrueba = {
  usuarioId: string;
  reclamos: { id: number; estado: string }[];
  categoriaVacia: { id: number; nombre: string } | null;
};

function reclamosDePrueba(...argumentos: string[]): string {
  // `node --import tsx` en lugar de `npx tsx`: así no hace falta una terminal, también en Windows.
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

let datos: ReclamosDePrueba;
const reclamo = (estado: string) => datos.reclamos.find((r) => r.estado === estado)!.id;
const pin = (page: Page, id: number) => page.getByRole("link", { name: new RegExp(`^Reclamo ${id}:`) });

test.beforeAll(() => {
  // Cada proceso de Playwright pone sus pines en su propia fila (ver `reclamos-de-prueba.ts`).
  datos = JSON.parse(reclamosDePrueba("crear", String(test.info().parallelIndex)).trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) reclamosDePrueba("borrar", datos.usuarioId);
});

test.beforeEach(async ({ page }) => {
  // El mapa de fondo es de OpenFreeMap. Se reemplaza por un estilo vacío para que el test no
  // dependa de un servicio externo: los pines se dibujan igual.
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({ json: { version: 8, sources: {}, layers: [{ id: "fondo", type: "background" }] } }),
  );
});

test("muestra cada reclamo como un pin, sin los anulados", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
  await expect(pin(page, reclamo("recibido"))).toHaveAccessibleName(`Reclamo ${reclamo("recibido")}: Bache, Recibido`);
  await expect(pin(page, reclamo("recibido"))).toBeVisible();
  await expect(pin(page, reclamo("en_proceso"))).toHaveAccessibleName(
    `Reclamo ${reclamo("en_proceso")}: Bache, En proceso`,
  );
  await expect(pin(page, reclamo("en_proceso"))).toBeVisible();
  await expect(pin(page, reclamo("anulado"))).toHaveCount(0);
});

test("tocar un pin abre el detalle del reclamo", async ({ page }) => {
  await page.goto("/");
  const id = reclamo("recibido");

  await pin(page, id).click();

  await expect(page).toHaveURL(new RegExp(`/reclamos/${id}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${id}` })).toBeVisible();
});

test("un pin también se abre con el teclado", async ({ page }) => {
  await page.goto("/");
  const id = reclamo("en_proceso");

  await pin(page, id).focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(new RegExp(`/reclamos/${id}$`));
});

test("el botón + Nuevo reclamo lleva al formulario", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("link", { name: "+ Nuevo reclamo" })).toHaveAttribute("href", "/reclamos/nuevo");
});

test("al elegir una categoría, solo quedan sus pines", async ({ page }) => {
  await page.goto("/");
  const filtro = page.getByRole("navigation", { name: "Filtrar por categoría" });
  await expect(filtro.getByRole("link", { name: "Todos" })).toHaveAttribute("aria-current", "page");
  await expect(pin(page, reclamo("resuelto"))).toBeVisible();

  await filtro.getByRole("link", { name: "Alumbrado" }).click();

  await expect(page).toHaveURL(/\/\?categoria=\d+$/);
  await expect(filtro.getByRole("link", { name: "Alumbrado" })).toHaveAttribute("aria-current", "page");
  await expect(pin(page, reclamo("resuelto"))).toBeVisible();
  await expect(pin(page, reclamo("recibido"))).toHaveCount(0);
  await expect(pin(page, reclamo("en_proceso"))).toHaveCount(0);
  await expect(page.getByText(/^No hay reclamos/)).toHaveCount(0);

  await filtro.getByRole("link", { name: "Todos" }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(pin(page, reclamo("recibido"))).toBeVisible();
  await expect(pin(page, reclamo("resuelto"))).toBeVisible();
});

test("una categoría que no existe en la dirección muestra todos los reclamos", async ({ page }) => {
  await page.goto("/?categoria=999999");

  await expect(
    page.getByRole("navigation", { name: "Filtrar por categoría" }).getByRole("link", { name: "Todos" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(pin(page, reclamo("recibido"))).toBeVisible();
});

test("si la categoría elegida no tiene reclamos, lo avisa", async ({ page }) => {
  // En CI siempre hay una (ver `reclamos-de-prueba.ts`); en una base de desarrollo con reclamos de
  // todas las categorías, no hay cómo probarlo.
  test.skip(!datos.categoriaVacia, "Todas las categorías tienen reclamos en esta base");
  const { nombre } = datos.categoriaVacia!;
  await page.goto("/");

  await page.getByRole("navigation", { name: "Filtrar por categoría" }).getByRole("link", { name: nombre }).click();

  await expect(page.getByRole("status")).toHaveText(`No hay reclamos de ${nombre}.`);
  await expect(page.getByRole("link", { name: /^Reclamo \d+:/ })).toHaveCount(0);
});

test("el mapa tiene nombre en castellano, también donde se llega con Tab", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("region", { name: "Mapa de la ciudad de La Rioja", exact: true })).toBeVisible();
  // MapLibre nombra "Map" a la parte del mapa que se enfoca con Tab y se mueve con las flechas.
  await expect(page.locator("canvas.maplibregl-canvas")).toHaveAttribute("aria-label", "Mapa");
  // El botón de los créditos del mapa es el único control de MapLibre que usa la app (#158). Es un
  // `<summary>`, no un `<button>`: por eso se busca por su clase y no por su rol.
  const creditos = page.locator("summary.maplibregl-ctrl-attrib-button");
  await expect(creditos).toBeVisible();
  await expect(creditos).toHaveAccessibleName("Mostrar u ocultar los créditos del mapa");
  await expect(creditos).toHaveAttribute("title", "Mostrar u ocultar los créditos del mapa");
  await expect(pin(page, reclamo("recibido"))).toBeVisible();
  await expect(page.getByText(AVISO_SIN_MAPA)).toHaveCount(0);
});

test("si el mapa no se puede cargar, lo avisa y los pines se siguen viendo", async ({ page }) => {
  // Como si OpenFreeMap no respondiera. Esta ruta se agrega después de la de `beforeEach`, así que gana.
  await page.route(ESTILO_MAPA, (ruta) => ruta.abort());
  await page.goto("/");

  const aviso = page.getByRole("alert").filter({ hasText: AVISO_SIN_MAPA });
  await expect(aviso).toBeVisible();
  // Con el mapa en blanco, los pines son lo único que queda: el aviso no los tapa, ni al botón.
  for (const estado of ["recibido", "en_proceso"]) {
    await expect(pin(page, reclamo(estado))).toBeVisible();
    await esperarQueNoSeSuperpongan(aviso, pin(page, reclamo(estado)));
  }
  await esperarQueNoSeSuperpongan(aviso, page.getByRole("link", { name: "+ Nuevo reclamo" }));
  await esperarQueNoSeSuperpongan(aviso, page.locator("summary.maplibregl-ctrl-attrib-button"));
});

test("si falla una tesela suelta, no avisa: el mapa se cargó", async ({ page }) => {
  // Un estilo que sí carga, con teselas que no responden.
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({
      json: {
        version: 8,
        sources: { teselas: { type: "raster", tiles: ["https://teselas.e2e.test/{z}/{x}/{y}.png"], tileSize: 256 } },
        layers: [{ id: "teselas", type: "raster", source: "teselas" }],
      },
    }),
  );
  const fallida = page.waitForEvent("requestfailed", (pedido) => pedido.url().startsWith("https://teselas.e2e.test/"));
  await page.route("https://teselas.e2e.test/**", (ruta) => ruta.abort());
  await page.goto("/");

  await fallida;
  await expect(pin(page, reclamo("recibido"))).toBeVisible();
  await expect(page.getByText(AVISO_SIN_MAPA)).toHaveCount(0);
});
