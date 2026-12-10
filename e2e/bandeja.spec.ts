import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR } from "./sesiones";

// Pantalla 8, Bandeja (G3): la tabla muestra los reclamos del área y tocar una fila abre la gestión.
// Los reclamos se crean antes de los tests y se borran al final (ver `bandeja-de-prueba.ts`). Otros
// tests corren a la vez y crean sus propios reclamos, así que se buscan las filas por número.

type Datos = {
  usuarioId: string;
  reclamos: { conAdhesiones: number; sinAdhesiones: number; anulado: number; deOtraArea: number };
};

function bandejaDePrueba(...argumentos: string[]): string {
  // `node --import tsx` en lugar de `npx tsx`: así no hace falta una terminal, también en Windows.
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/bandeja-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

let datos: Datos;

test.beforeAll(() => {
  datos = JSON.parse(bandejaDePrueba("crear").trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) bandejaDePrueba("borrar", datos.usuarioId);
});

const fila = (page: Page, id: number) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name: `Reclamo ${id}`, exact: true }) });

// Números de reclamo en el orden en que aparecen en la tabla.
const numerosEnLaTabla = async (page: Page) =>
  (await page.getByRole("table").getByRole("link").allTextContents()).map(Number);

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("la tabla muestra solo los reclamos de su área, de mayor a menor adhesión", async ({ page }) => {
    await page.goto("/bandeja");

    await expect(page.getByRole("heading", { level: 1, name: "Reclamos del área" })).toBeVisible();
    await expect(page.getByText("Área: Mantenimiento vial")).toBeVisible();
    await expect(page.getByRole("columnheader")).toHaveText(["#", "Categoría", "Dirección", "Fecha", "Adhesiones", "Estado"]);

    const { conAdhesiones, sinAdhesiones, anulado, deOtraArea } = datos.reclamos;
    await expect(fila(page, conAdhesiones).getByRole("cell")).toHaveText([
      String(conAdhesiones),
      "Bache",
      `Av. de prueba ${datos.usuarioId}`,
      /^\d{2}\/\d{2}\/\d{4}$/,
      "2",
      "Recibido",
    ]);
    await expect(fila(page, sinAdhesiones).getByRole("cell")).toContainText(["Bache", "Sin dirección", "0"]);
    await expect(fila(page, anulado)).toHaveCount(0);
    await expect(fila(page, deOtraArea)).toHaveCount(0);

    const numeros = await numerosEnLaTabla(page);
    expect(numeros.indexOf(conAdhesiones)).toBeLessThan(numeros.indexOf(sinAdhesiones));
  });

  test("tocar cualquier parte de una fila abre la gestión del reclamo", async ({ page }) => {
    await page.goto("/bandeja");
    const id = datos.reclamos.conAdhesiones;

    // Se toca el centro de la dirección, no el número, para comprobar que toda la fila es el enlace.
    // Se usa el mouse: `click()` sobre la celda se niega, justamente porque el enlace la cubre.
    const direccion = await fila(page, id).getByRole("cell", { name: `Av. de prueba ${datos.usuarioId}` }).boundingBox();
    await page.mouse.click(direccion!.x + direccion!.width / 2, direccion!.y + direccion!.height / 2);

    await expect(page).toHaveURL(new RegExp(`/bandeja/${id}$`));
  });

  test("una fila también se abre con el teclado", async ({ page }) => {
    await page.goto("/bandeja");
    const id = datos.reclamos.sinAdhesiones;

    await page.getByRole("link", { name: `Reclamo ${id}`, exact: true }).focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(new RegExp(`/bandeja/${id}$`));
  });
});

test.describe("con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("la tabla muestra los reclamos de todas las áreas, con su área", async ({ page }) => {
    await page.goto("/bandeja");

    await expect(page.getByRole("heading", { level: 1, name: "Reclamos de todas las áreas" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Área" })).toBeVisible();
    await expect(fila(page, datos.reclamos.conAdhesiones)).toContainText("Mantenimiento vial");
    await expect(fila(page, datos.reclamos.deOtraArea)).toContainText("Dirección General de Electromecánica");
    await expect(fila(page, datos.reclamos.anulado)).toHaveCount(0);
  });
});
