import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { borrarVecinas, crearReclamoDesdeLaPantalla, crearVecina, type Vecina } from "./recorrido-de-prueba";
import { ARCHIVO_SESION_OPERADOR } from "./sesiones";

// C3: una vecina crea un reclamo desde la pantalla, como en C1. El operador del área lo encuentra en
// la pantalla 8, Bandeja (G5), lo abre en la pantalla 9, Gestión de reclamo (G6), y lo pasa a En
// proceso y después a Resuelto, con una observación en cada cambio (G7). La vecina ve el estado nuevo
// en Mis reclamos (R9) y en el detalle de su reclamo (R10), con las observaciones en el historial.
//
// Los dos usan el mismo navegador, uno después del otro: se cambia la cookie de sesión, como en C2.
// El operador es el de `preparar-base.ts`, del área de Bache.

// A más de 30 metros de los lugares de los demás tests, y uno por proyecto, porque `celular` y
// `escritorio` corren a la vez: el reclamo nuevo no les aparece como cercano a los otros.
const LUGARES: Record<string, { latitude: number; longitude: number }> = {
  celular: { latitude: -29.445, longitude: -66.87 },
  escritorio: { latitude: -29.445, longitude: -66.865 },
};

test.use({ permissions: ["geolocation"] });
test.beforeEach(({ context }, info) => context.setGeolocation(LUGARES[info.project.name]));

let vecina: Vecina;

test.beforeEach(() => {
  vecina = crearVecina();
});

test.afterEach(() => borrarVecinas(vecina));

/** El valor de un dato de la pantalla, por su nombre (por ejemplo, "Estado"). */
const dato = (page: Page, nombre: string) =>
  page.locator("dt", { hasText: new RegExp(`^${nombre}$`) }).locator("xpath=following-sibling::dd[1]");

const historial = (page: Page) => page.getByRole("list", { name: "Historial" }).getByRole("listitem");

// Fecha y hora como las muestra el historial: "12/03/2026 10:41".
const FECHA_Y_HORA = String.raw`\d{2}/\d{2}/\d{4} \d{2}:\d{2}`;

/** Cambia el estado desde la pantalla de gestión, con una observación, y espera que se guarde. */
async function cambiarEstado(page: Page, estado: string, observacion: string) {
  await page.getByLabel("Nuevo estado").selectOption(estado);
  await page.getByLabel("Observación").fill(observacion);
  await page.getByRole("button", { name: "Guardar cambio" }).click();
  await expect(page.getByRole("status")).toHaveText(`El reclamo pasó a ${estado}.`);
  await expect(dato(page, "Estado")).toHaveText(estado);
}

test("un operador resuelve el reclamo y la vecina ve el estado nuevo", async ({ page, context, baseURL }) => {
  await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
  const id = await crearReclamoDesdeLaPantalla(page, {
    descripcion: "Pozo que junta agua en la esquina",
    direccion: "Rivadavia y 9 de Julio",
  });

  // El operador entra con la sesión que guardó `sesion.setup.ts`.
  await context.clearCookies();
  await context.addCookies(JSON.parse(readFileSync(ARCHIVO_SESION_OPERADOR, "utf8")).cookies);
  await page.goto("/bandeja");
  await page.getByRole("link", { name: `Reclamo ${id}`, exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/bandeja/${id}$`));
  await expect(page.getByText("📍 Rivadavia y 9 de Julio")).toBeVisible();
  await expect(page.getByText("Pozo que junta agua en la esquina")).toBeVisible();
  await expect(dato(page, "Estado")).toHaveText("Recibido");

  await cambiarEstado(page, "En proceso", "Se asignó cuadrilla");
  await cambiarEstado(page, "Resuelto", "Se tapó el pozo");

  // La vecina vuelve a entrar y ve el estado nuevo.
  await context.clearCookies();
  await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
  await page.goto("/mis-reclamos");
  const filas = page.getByRole("list", { name: "Mis reclamos" }).getByRole("listitem");
  await expect(filas).toHaveText([new RegExp(`^BacheReclamo ${id} · \\d{2}/\\d{2}/\\d{4}Resuelto$`)]);
  await filas.getByRole("link").click();

  await expect(page).toHaveURL(new RegExp(`/mis-reclamos/${id}$`));
  await expect(dato(page, "Estado")).toHaveText("Resuelto");
  await expect(historial(page)).toHaveText([
    new RegExp(`^Recibido · ${FECHA_Y_HORA}$`),
    new RegExp(`^En proceso · ${FECHA_Y_HORA} · "Se asignó cuadrilla"$`),
    new RegExp(`^Resuelto · ${FECHA_Y_HORA} · "Se tapó el pozo"$`),
  ]);
  // Un reclamo resuelto ya no se puede anular.
  await expect(page.getByRole("button", { name: "Anular reclamo" })).toHaveCount(0);
});
