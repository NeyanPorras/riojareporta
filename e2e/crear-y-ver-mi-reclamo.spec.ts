import { expect, test } from "@playwright/test";
import { borrarVecinas, crearReclamoDesdeLaPantalla, crearVecina, esperarQueCargue, type Vecina } from "./recorrido-de-prueba";

// C1: el recorrido completo del vecino. Crea un reclamo desde la pantalla 4, Nuevo reclamo (R5 a R8),
// con una foto, la ubicación del GPS, la descripción y la dirección, y lo encuentra en la pantalla 5,
// Mis reclamos (R9), y en la pantalla 6, Detalle de mi reclamo (R10).
//
// Junto con C2 (`otro-vecino-adhiere.spec.ts`), son los únicos tests que crean un reclamo desde la
// pantalla (ver `recorrido-de-prueba.ts`).

// A más de 30 metros de los lugares que usan los demás tests: el reclamo nuevo no les aparece como
// cercano (`RADIO_DE_CERCANIA`) mientras corren a la vez.
const LUGAR = { latitude: -29.43, longitude: -66.87 };

test.use({ geolocation: LUGAR, permissions: ["geolocation"] });

let vecina: Vecina;

test.beforeAll(() => {
  vecina = crearVecina();
});

test.afterAll(() => borrarVecinas(vecina));

/** La fecha de hoy como la muestra la app, en la hora de La Rioja. */
const hoy = () =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/La_Rioja",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

test("un vecino crea un reclamo con foto y ubicación, y lo ve en Mis reclamos y en su detalle", async ({ page, context, baseURL }) => {
  await context.addCookies([{ ...vecina.cookie, url: baseURL! }]);
  const id = await crearReclamoDesdeLaPantalla(page, {
    descripcion: "Pozo grande frente a la escuela",
    direccion: "Av. Ortiz de Ocampo y Bolívar",
  });

  // Al crearlo, la app abre el detalle público del reclamo nuevo.
  await expect(page.locator("dl")).toContainText("EstadoRecibido");
  await esperarQueCargue(page.getByRole("img", { name: "Foto 1 de 1" }));

  await page.goto("/mis-reclamos");
  const filas = page.getByRole("list", { name: "Mis reclamos" }).getByRole("listitem");
  await expect(filas).toHaveText([`BacheReclamo ${id} · ${hoy()}Recibido`]);
  await filas.getByRole("link").click();

  await expect(page).toHaveURL(new RegExp(`/mis-reclamos/${id}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Mi reclamo ${id}` })).toBeVisible();
  const datos = page.locator("dl");
  await expect(datos).toContainText("CategoríaBache");
  await expect(datos).toContainText("EstadoRecibido");
  await expect(datos).toContainText("DirecciónAv. Ortiz de Ocampo y Bolívar");
  await expect(datos).toContainText("DescripciónPozo grande frente a la escuela");
  await expect(datos).toContainText(`Fecha${hoy()}`);
  await expect(page.getByRole("list", { name: "Historial" }).getByRole("listitem")).toHaveText([/^Recibido · /]);
  await esperarQueCargue(page.getByRole("img", { name: "Foto 1 de 1" }));
});
