import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext } from "@playwright/test";
import { FOTO_DE_MIS_RECLAMOS } from "./mis-reclamos-de-prueba-foto";

// Pantalla 5, Mis reclamos (R9): la lista de los reclamos del vecino, con su estado. Cada corrida
// usa sus propias vecinas (ver `mis-reclamos-de-prueba.ts`), así no la afectan los reclamos que
// crean los demás tests.

type Cookie = { name: string; value: string };
type DatosDePrueba = {
  usuarios: string[];
  cookieConReclamos: Cookie;
  cookieSinReclamos: Cookie;
  reclamos: { recibido: number; enProceso: number; resuelto: number; anulado: number };
  ajeno: number;
};

function misReclamosDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/mis-reclamos-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

// PNG de 1 x 1 píxel, para responder a la foto de prueba.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let datos: DatosDePrueba;

test.beforeAll(() => {
  // Las cookies son la última línea: antes puede haber avisos de Better Auth.
  datos = JSON.parse(misReclamosDePrueba("crear").trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) misReclamosDePrueba("borrar", ...datos.usuarios);
});

async function ingresarCon(context: BrowserContext, cookie: Cookie, baseURL: string | undefined) {
  await context.addCookies([{ ...cookie, url: baseURL! }]);
}

test("lista solo los reclamos de la vecina, del más nuevo al más viejo, con su estado", async ({ page, context, baseURL }) => {
  await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "image/png", body: PNG }),
  );
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await expect(page.getByRole("heading", { level: 1, name: "Mis reclamos" })).toBeVisible();
  const filas = page.getByRole("list", { name: "Mis reclamos" }).getByRole("listitem");
  const { recibido, enProceso, resuelto, anulado } = datos.reclamos;
  await expect(filas).toHaveText([
    `BacheReclamo ${recibido} · 12/03/2026Recibido`,
    `PodaReclamo ${enProceso} · 02/03/2026En proceso`,
    `BacheReclamo ${resuelto} · 20/02/2026Resuelto`,
    `PodaReclamo ${anulado} · 11/02/2026Anulado`,
  ]);
  // El reclamo de otro vecino no aparece.
  await expect(page.getByText(`Reclamo ${datos.ajeno} `)).toHaveCount(0);
  // La miniatura es la foto del reclamo; los que no tienen foto muestran un recuadro vacío.
  await expect(filas.first().locator("img")).toHaveAttribute("src", FOTO_DE_MIS_RECLAMOS);
  await expect(filas.nth(1).locator("img")).toHaveCount(0);
  // Solo el anulado no es un enlace: el detalle público no muestra los anulados (ver `seAbreDesdeMisReclamos`).
  await expect(filas.nth(0).getByRole("link")).toHaveCount(1);
  await expect(filas.nth(1).getByRole("link")).toHaveCount(1);
  await expect(filas.nth(2).getByRole("link")).toHaveCount(1);
  await expect(filas.nth(3).getByRole("link")).toHaveCount(0);
});

test("tocar un reclamo abre su detalle", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await page.getByRole("link", { name: new RegExp(`Reclamo ${datos.reclamos.enProceso} `) }).click();

  await expect(page).toHaveURL(new RegExp(`/reclamos/${datos.reclamos.enProceso}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${datos.reclamos.enProceso}` })).toBeVisible();
});

test("sin reclamos, avisa y ofrece hacer uno", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieSinReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await expect(page.getByText("Todavía no hiciste ningún reclamo.")).toBeVisible();
  await page.getByRole("link", { name: "+ Nuevo reclamo" }).click();
  await expect(page).toHaveURL(/\/reclamos\/nuevo$/);
});

test("desde el mapa se llega a Mis reclamos", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieSinReclamos, baseURL);
  await page.goto("/");

  await page.getByRole("link", { name: "Mis reclamos" }).click();

  await expect(page).toHaveURL(/\/mis-reclamos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mis reclamos" })).toBeVisible();
});

test("sin sesión, lleva al ingreso", async ({ page }) => {
  await page.goto("/mis-reclamos");

  await expect(page).toHaveURL(/\/ingreso$/);
});
