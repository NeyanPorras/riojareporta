import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext } from "@playwright/test";
import { fotoDeMisReclamos } from "./mis-reclamos-de-prueba-foto";

// Pantalla 5, Mis reclamos (R9): la lista de los reclamos del vecino, con su estado, y pantalla 6,
// Detalle de mi reclamo (R10), con el botón para anular (R11). Cada corrida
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
  await expect(filas.first().locator("img")).toHaveAttribute("src", fotoDeMisReclamos(datos.usuarios[0]));
  await expect(filas.nth(1).locator("img")).toHaveCount(0);
  // Todas las filas abren el detalle de mi reclamo, también la del anulado.
  for (const [i, id] of [recibido, enProceso, resuelto, anulado].entries()) {
    await expect(filas.nth(i).getByRole("link")).toHaveAttribute("href", `/mis-reclamos/${id}`);
  }
});

// Pantalla 6, Detalle de mi reclamo (R10).

test("tocar un reclamo abre su detalle, con los datos y el historial de estados", async ({ page, context, baseURL }) => {
  const { enProceso } = datos.reclamos;
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await page.getByRole("link", { name: new RegExp(`Reclamo ${enProceso} `) }).click();

  await expect(page).toHaveURL(new RegExp(`/mis-reclamos/${enProceso}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${enProceso}` })).toBeVisible();
  await expect(page.getByText("Este reclamo no tiene fotos.")).toBeVisible();
  const datosDelReclamo = page.locator("dl");
  await expect(datosDelReclamo).toContainText("CategoríaPoda");
  await expect(datosDelReclamo).toContainText("EstadoEn proceso");
  await expect(datosDelReclamo).toContainText("DirecciónCalle Flor del Aire 450");
  await expect(datosDelReclamo).toContainText("DescripciónUna rama grande tapa la vereda.");
  await expect(datosDelReclamo).toContainText("Fecha02/03/2026");
  await expect(datosDelReclamo).toContainText("AdhesionesTodavía nadie adhirió");
  // Del más viejo al más nuevo, en la hora de La Rioja, sin decir quién hizo el cambio.
  await expect(page.getByRole("list", { name: "Historial" }).getByRole("listitem")).toHaveText([
    "Recibido · 02/03/2026 10:00",
    'En proceso · 03/03/2026 09:12 · "Se asignó cuadrilla"',
  ]);

  await page.getByRole("link", { name: "← Mis reclamos" }).click();
  await expect(page).toHaveURL(/\/mis-reclamos$/);
});

test("un reclamo anulado también abre su detalle", async ({ page, context, baseURL }) => {
  const { anulado } = datos.reclamos;
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await page.getByRole("link", { name: new RegExp(`Reclamo ${anulado} `) }).click();

  await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${anulado}` })).toBeVisible();
  await expect(page.locator("dl")).toContainText("EstadoAnulado");
  await expect(page.getByRole("list", { name: "Historial" }).getByRole("listitem")).toHaveText([
    "Recibido · 11/02/2026 10:00",
    "Anulado · 11/02/2026 11:30",
  ]);
});

test("muestra las fotos del reclamo", async ({ page, context, baseURL }) => {
  await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "image/png", body: PNG }),
  );
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto(`/mis-reclamos/${datos.reclamos.recibido}`);

  await expect(page.getByRole("list", { name: "Fotos del reclamo" }).getByRole("img", { name: "Foto 1 de 1" })).toHaveAttribute(
    "src",
    fotoDeMisReclamos(datos.usuarios[0]),
  );
});

test("el reclamo de otro vecino no se encuentra", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieConReclamos, baseURL);
  await page.goto(`/mis-reclamos/${datos.ajeno}`);

  await expect(page.getByRole("heading", { level: 1, name: "No encontramos ese reclamo" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a Mis reclamos" }).click();
  await expect(page).toHaveURL(/\/mis-reclamos$/);
});

test("sin reclamos, avisa y ofrece hacer uno", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieSinReclamos, baseURL);
  await page.goto("/mis-reclamos");

  await expect(page.getByText("Todavía no hiciste ningún reclamo.")).toBeVisible();
  await page.getByRole("link", { name: "+ Nuevo reclamo" }).click();
  await expect(page).toHaveURL(/\/reclamos\/nuevo$/);
});

test("desde el mapa se llega a Mis reclamos, con la pestaña de abajo", async ({ page, context, baseURL }) => {
  await ingresarCon(context, datos.cookieSinReclamos, baseURL);
  await page.goto("/");

  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Mis reclamos" }).click();

  await expect(page).toHaveURL(/\/mis-reclamos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mis reclamos" })).toBeVisible();
});

test("sin sesión, lleva al ingreso", async ({ page }) => {
  await page.goto("/mis-reclamos");

  await expect(page).toHaveURL(/\/ingreso$/);
});

test("sin sesión, el detalle de mi reclamo también lleva al ingreso", async ({ page }) => {
  await page.goto(`/mis-reclamos/${datos.reclamos.enProceso}`);

  await expect(page).toHaveURL(/\/ingreso$/);
});

// Anular (R11). Este test anula un reclamo, así que crea sus propios datos: los demás tests de este
// archivo, que pueden correr a la vez, esperan el reclamo en Recibido.
test("en Recibido, Anular reclamo pide confirmación y lo anula", async ({ page, context, baseURL }) => {
  const propios: DatosDePrueba = JSON.parse(misReclamosDePrueba("crear").trim().split("\n").at(-1)!);
  try {
    const { recibido } = propios.reclamos;
    await ingresarCon(context, propios.cookieConReclamos, baseURL);
    await page.goto(`/mis-reclamos/${recibido}`);
    await expect(page.locator("dl")).toContainText("EstadoRecibido");

    // Cancelar no anula.
    await page.getByRole("button", { name: "Anular reclamo" }).click();
    await expect(page.getByText(`¿Anular el reclamo ${recibido}? No se puede deshacer.`)).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText(`¿Anular el reclamo ${recibido}? No se puede deshacer.`)).toHaveCount(0);
    await page.reload();
    await expect(page.locator("dl")).toContainText("EstadoRecibido");

    await page.getByRole("button", { name: "Anular reclamo" }).click();
    await page.getByRole("button", { name: "Sí, anular" }).click();

    // La pantalla se vuelve a dibujar: el reclamo queda anulado, con su registro en el historial y sin el botón.
    await expect(page.locator("dl")).toContainText("EstadoAnulado");
    await expect(page.getByRole("list", { name: "Historial" }).getByRole("listitem").last()).toHaveText(/^Anulado · /);
    await expect(page.getByRole("button", { name: "Anular reclamo" })).toHaveCount(0);

    // En la lista también figura anulado, y deja de verse en el detalle público.
    await page.getByRole("link", { name: "← Mis reclamos" }).click();
    await expect(page.getByRole("link", { name: new RegExp(`Reclamo ${recibido} `) })).toContainText("Anulado");
    await page.goto(`/reclamos/${recibido}`);
    await expect(page.getByRole("heading", { level: 1, name: "No encontramos ese reclamo" })).toBeVisible();
  } finally {
    misReclamosDePrueba("borrar", ...propios.usuarios);
  }
});

test("el botón Anular reclamo solo aparece en Recibido", async ({ page, context, baseURL }) => {
  const { recibido, enProceso, resuelto, anulado } = datos.reclamos;
  await ingresarCon(context, datos.cookieConReclamos, baseURL);

  await page.goto(`/mis-reclamos/${recibido}`);
  await expect(page.getByRole("button", { name: "Anular reclamo" })).toBeVisible();
  for (const id of [enProceso, resuelto, anulado]) {
    await page.goto(`/mis-reclamos/${id}`);
    await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${id}` })).toBeVisible();
    await expect(page.getByRole("button", { name: "Anular reclamo" })).toHaveCount(0);
  }
});
