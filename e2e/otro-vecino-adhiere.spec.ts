import { expect, test, type Page } from "@playwright/test";
import { borrarVecinas, crearReclamoDesdeLaPantalla, crearVecina, type Vecina } from "./recorrido-de-prueba";

// C2: un vecino crea un reclamo desde la pantalla, como en C1, y otro vecino lo encuentra en la
// pantalla 2, Mapa (M3), abre su detalle (M5) y adhiere con "Yo también" (M6 y M7).
//
// Los dos vecinos usan el mismo navegador, uno después del otro: se cambia la cookie de sesión. Así
// el segundo también usa el celular o la computadora del proyecto.

// Debajo de las filas de pines de `reclamos-de-prueba.ts` y a la derecha del lugar de C1, para que
// ningún otro pin tape el de este reclamo, pero dentro de lo que el mapa muestra al abrirse. Cada
// proyecto usa su propio lugar, porque `celular` y `escritorio` corren a la vez. Están a más de
// 30 metros de los lugares de los demás tests: el reclamo nuevo no les aparece como cercano.
const LUGARES: Record<string, { latitude: number; longitude: number }> = {
  celular: { latitude: -29.4296, longitude: -66.8518 },
  escritorio: { latitude: -29.4296, longitude: -66.8438 },
};

test.use({ permissions: ["geolocation"] });
test.beforeEach(({ context }, info) => context.setGeolocation(LUGARES[info.project.name]));

let autora: Vecina;
let vecino: Vecina;

// Se crean y se borran en cada test, no una vez por proceso: si el test se repite, el reclamo de la
// vez anterior ya no está, y su pin no tapa el del nuevo, que va en el mismo lugar.
test.beforeEach(() => {
  autora = crearVecina();
  vecino = crearVecina();
});

test.afterEach(() => borrarVecinas(autora, vecino));

/** El valor de un dato del detalle, por su nombre (por ejemplo, "Adhesiones"). */
const dato = (page: Page, nombre: string) =>
  page.locator("dt", { hasText: new RegExp(`^${nombre}$`) }).locator("xpath=following-sibling::dd[1]");

test("otro vecino ve el reclamo en el mapa y adhiere con Yo también", async ({ page, context, baseURL }) => {
  await context.addCookies([{ ...autora.cookie, url: baseURL! }]);
  const id = await crearReclamoDesdeLaPantalla(page, {
    descripcion: "Vereda rota frente al almacén",
    direccion: "Pelagio B. Luna 800",
  });
  // Nadie adhiere a su propio reclamo: la autora ve por qué, en lugar del botón.
  await expect(page.getByText("No podés adherir a tu propio reclamo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Yo también" })).toHaveCount(0);
  await expect(dato(page, "Adhesiones")).toHaveText("Todavía nadie adhirió");

  await context.clearCookies();
  await context.addCookies([{ ...vecino.cookie, url: baseURL! }]);
  await page.goto("/");

  const pin = page.getByRole("link", { name: `Reclamo ${id}: Bache, Recibido` });
  await expect(pin).toBeVisible();
  await pin.click();

  await expect(page).toHaveURL(new RegExp(`/reclamos/${id}$`));
  await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${id}` })).toBeVisible();
  await expect(dato(page, "Dirección")).toHaveText("Pelagio B. Luna 800");
  await expect(dato(page, "Adhesiones")).toHaveText("Todavía nadie adhirió");
  const boton = page.getByRole("button", { name: "Yo también" });
  await expect(boton).toHaveAttribute("aria-pressed", "false");

  await boton.click();

  await expect(boton).toHaveAttribute("aria-pressed", "true");
  await expect(boton).toBeDisabled();
  await expect(page.getByText("Adheriste a este reclamo.")).toBeVisible();
  await expect(dato(page, "Adhesiones")).toHaveText("1 vecino adhirió");

  // La adhesión quedó guardada: al volver a abrir el detalle, el botón sigue marcado.
  await page.reload();
  await expect(page.getByRole("button", { name: "Yo también" })).toHaveAttribute("aria-pressed", "true");
  await expect(dato(page, "Adhesiones")).toHaveText("1 vecino adhirió");
});
