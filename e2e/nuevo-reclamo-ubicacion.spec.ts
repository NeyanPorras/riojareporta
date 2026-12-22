import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { irAlPaso3, simularMapa } from "./nuevo-reclamo-de-prueba";
import { sesionParaSubirFotos } from "./sesiones";
import { comprobarTextosDelMapaEnEspanol } from "./textos-del-mapa";

// Pantalla 4, Nuevo reclamo, paso 3 (R7): la ubicación por GPS con el pin ajustable, y el aviso de
// reclamo cercano (M9). Playwright
// simula el GPS del navegador: con `geolocation` y el permiso, el navegador "está" en ese lugar;
// sin el permiso, el pedido de ubicación falla como cuando el vecino no lo da.

// Cada test sube una foto en el paso 2: usa una de las vecinas que suben fotos, para no llegar al límite por día (#188).
test.use({ storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)) });

// Cerca de la plaza 25 de Mayo, en la ciudad de La Rioja.
const EN_LA_RIOJA = { latitude: -29.4125, longitude: -66.8562 };
// Chilecito, en la misma provincia pero fuera de la ciudad (#151).
const EN_CHILECITO = { latitude: -29.1619, longitude: -67.4975 };
// Unos 50 m al norte del límite sur de la ciudad (LIMITES_LA_RIOJA).
const CERCA_DEL_LIMITE_SUR = { latitude: -29.4805, longitude: -66.8558 };

const pin = (page: Page) => page.getByRole("button", { name: "Ubicación del problema. Movela con las flechas del teclado." });
const estado = (page: Page) => page.getByRole("status");
const siguiente = (page: Page) => page.getByRole("button", { name: "Siguiente" });

test.beforeEach(async ({ page }) => {
  await simularMapa(page);
});

// Posición del pin en la pantalla una vez que el mapa terminó de acercarse a la ubicación del GPS:
// mientras se mueve la vista, el pin cambia de lugar en la pantalla aunque no se haya movido.
async function posicionQuieta(page: Page) {
  let anterior = "";
  await expect
    .poll(async () => {
      const caja = await pin(page).boundingBox();
      const actual = JSON.stringify(caja);
      const quieta = actual === anterior;
      anterior = actual;
      return quieta;
    }, { intervals: [250] })
    .toBe(true);
  return (await pin(page).boundingBox())!;
}

test.describe("con el GPS funcionando", () => {
  test.use({ geolocation: EN_LA_RIOJA, permissions: ["geolocation"] });

  test("pone el pin donde está el vecino, y al volver al paso 3 lo conserva", async ({ page }) => {
    await irAlPaso3(page);

    await expect(estado(page)).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    await expect(pin(page)).toBeVisible();

    await siguiente(page).click();
    await expect(page.getByText("Paso 4 de 5")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Descripción" })).toBeVisible();

    await page.getByRole("button", { name: "Volver" }).click();
    await expect(page.getByText("Paso 3 de 5")).toBeVisible();
    await expect(pin(page)).toBeVisible();
    await expect(siguiente(page)).toBeEnabled();
  });

  test("el pin se puede arrastrar a otro lugar", async ({ page }) => {
    await irAlPaso3(page);
    await expect(estado(page)).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    const antes = await posicionQuieta(page);

    // Se agarra el pin por el medio y se lo lleva 60 píxeles a la derecha y 40 hacia abajo, de a poco.
    await page.mouse.move(antes.x + antes.width / 2, antes.y + antes.height / 2);
    await page.mouse.down();
    await page.mouse.move(antes.x + antes.width / 2 + 60, antes.y + antes.height / 2 + 40, { steps: 10 });
    await page.mouse.up();

    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
    const despues = await posicionQuieta(page);
    expect(despues.x - antes.x).toBeCloseTo(60, -1);
    expect(despues.y - antes.y).toBeCloseTo(40, -1);
  });

  test("el pin se puede correr con las flechas del teclado, sin perder el foco", async ({ page }) => {
    await irAlPaso3(page);
    await expect(estado(page)).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    const antes = await posicionQuieta(page);

    await pin(page).focus();
    await page.keyboard.press("ArrowUp");
    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
    await expect(pin(page)).toBeFocused();
    const conUnaFlecha = antes.y - (await posicionQuieta(page)).y;
    expect(conUnaFlecha).toBeGreaterThan(0);

    // Cada flecha lo sigue corriendo: el foco se queda en el pin.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowUp");
      await expect(pin(page)).toBeFocused();
    }

    // Cinco flechas hacia el norte: el pin sube unas cinco veces lo que subió con una, sin correrse de costado.
    const despues = await posicionQuieta(page);
    expect(antes.y - despues.y).toBeGreaterThan(conUnaFlecha * 3.5);
    expect(despues.x).toBeCloseTo(antes.x, 0);
  });
});

test.describe("fuera de la ciudad de La Rioja (#151)", () => {
  test.use({ permissions: ["geolocation"] });

  test("si el GPS ubica al vecino fuera de la ciudad, lo avisa y no pone el pin", async ({ page, context }) => {
    await context.setGeolocation(EN_CHILECITO);
    await irAlPaso3(page);

    await expect(estado(page)).toHaveText(
      "Tu ubicación está fuera de la ciudad de La Rioja. Tocá el mapa donde está el problema.",
    );
    await expect(pin(page)).toHaveCount(0);
    await expect(siguiente(page)).toBeDisabled();
  });

  test("el pin no se puede correr afuera de la ciudad", async ({ page, context }) => {
    await context.setGeolocation(CERCA_DEL_LIMITE_SUR);
    await irAlPaso3(page);
    await expect(estado(page)).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    const antes = await posicionQuieta(page);

    // Cada flecha lo corre 5 m: con 20 hacia el sur, pasaría el límite.
    await pin(page).focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowDown");

    await expect(estado(page)).toHaveText("Ese lugar está fuera de la ciudad de La Rioja. Marcá un lugar dentro de la ciudad.");
    // El pin se queda en el último lugar dentro de la ciudad, y con ese se puede seguir.
    const despues = await posicionQuieta(page);
    expect(despues.y - antes.y).toBeGreaterThan(0);
    await expect(siguiente(page)).toBeEnabled();
  });

  test("el mapa no deja salir de la ciudad", async ({ page }) => {
    await irAlPaso3(page);
    const mapa = page.getByRole("region", { name: /^Mapa para marcar dónde está el problema/ });
    await expect(mapa.locator("canvas")).toBeVisible();

    // Se arrastra el mapa hacia la derecha 10 veces, 250 píxeles cada una: sin límites, la vista
    // llegaría a unos 40 km al oeste. Con los límites, se queda en el borde de la ciudad, y el
    // lugar que se toca en el medio del mapa sigue dentro.
    const caja = (await mapa.boundingBox())!;
    const y = caja.y + caja.height / 2;
    for (let i = 0; i < 10; i++) {
      await page.mouse.move(caja.x + 20, y);
      await page.mouse.down();
      await page.mouse.move(caja.x + 270, y, { steps: 5 });
      await page.mouse.up();
    }
    await mapa.click();

    await expect(pin(page)).toBeVisible();
    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
  });
});

test.describe("con un GPS que primero da una ubicación aproximada", () => {
  test.use({ permissions: ["geolocation"] });

  test("avisa que es aproximada y, cuando llega una precisa, mueve el pin ahí", async ({ page, context }) => {
    // Como un teléfono que todavía no tiene señal de GPS: la ubicación sale del wifi, a 500 m.
    await context.setGeolocation({ ...EN_LA_RIOJA, accuracy: 500 });
    await irAlPaso3(page);

    await expect(estado(page)).toHaveText(
      "Ubicación aproximada (a unos 500 m). Revisá el pin y movelo si hace falta.",
    );
    await expect(pin(page)).toBeVisible();
    await expect(siguiente(page)).toBeEnabled();

    // Llega la señal del GPS, unos 200 m al este.
    await context.setGeolocation({ latitude: EN_LA_RIOJA.latitude, longitude: EN_LA_RIOJA.longitude + 0.002, accuracy: 10 });

    await expect(estado(page)).toHaveText("Ubicación tomada por GPS. Mové el pin si hace falta.");
    await expect(pin(page)).toBeVisible();
  });

  test("si el vecino mueve el pin mientras tanto, la ubicación que llega después no lo mueve", async ({ page, context }) => {
    await context.setGeolocation({ ...EN_LA_RIOJA, accuracy: 500 });
    await irAlPaso3(page);
    await expect(estado(page)).toHaveText(
      "Ubicación aproximada (a unos 500 m). Revisá el pin y movelo si hace falta.",
    );
    await pin(page).focus();
    await page.keyboard.press("ArrowUp");
    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
    const marcada = await posicionQuieta(page);

    await context.setGeolocation({ latitude: EN_LA_RIOJA.latitude, longitude: EN_LA_RIOJA.longitude + 0.002, accuracy: 10 });

    // Se comprueba que nada cambie: se espera más de lo que tarda en llegar la ubicación nueva, que en
    // el test anterior llega enseguida.
    await page.waitForTimeout(1_500);
    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
    expect(await posicionQuieta(page)).toEqual(marcada);
  });
});

test.describe("sin permiso para usar la ubicación", () => {
  test.use({ permissions: [] });

  test("avisa, no deja seguir hasta marcar el lugar, y se marca tocando el mapa", async ({ page }) => {
    await irAlPaso3(page);

    await expect(estado(page)).toHaveText(
      "No tenemos permiso para usar tu ubicación. Tocá el mapa donde está el problema.",
    );
    await expect(pin(page)).toHaveCount(0);
    await expect(siguiente(page)).toBeDisabled();

    // Se toca el mapa una vez que MapLibre lo dibujó: antes, todavía no escucha los toques.
    const mapa = page.getByRole("region", { name: /^Mapa para marcar dónde está el problema/ });
    await expect(mapa.locator("canvas")).toBeVisible();
    await comprobarTextosDelMapaEnEspanol(page);
    await mapa.click();

    await expect(pin(page)).toBeVisible();
    await expect(estado(page)).toHaveText("Ubicación marcada en el mapa. Podés moverla si hace falta.");
    await siguiente(page).click();
    await expect(page.getByText("Paso 4 de 5")).toBeVisible();
  });
});

test.describe("aviso de reclamo cercano (M9)", () => {
  test.use({ permissions: ["geolocation"] });

  function reclamoCercano(...argumentos: string[]): string {
    return execFileSync(process.execPath, ["--import", "tsx", "e2e/reclamo-cercano-de-prueba.ts", ...argumentos], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
  }

  let reclamo: { usuarioId: string; id: number };
  // Cada proceso usa su propio lugar, a 1 km de los demás y lejos de la plaza, para que un reclamo
  // de prueba no aparezca en el aviso de otro test. Se reparten en filas de 4, para que con muchos
  // procesos sigan dentro de la ciudad (#151).
  let lugar: { latitude: number; longitude: number };

  test.beforeAll(() => {
    const indice = test.info().parallelIndex;
    lugar = { latitude: -29.43 - (indice % 4) * 0.01, longitude: -66.87 + Math.floor(indice / 4) * 0.01 };
    // Unos 20 m al norte del vecino: 0,00018 grados de latitud son unos 20 m.
    reclamo = JSON.parse(
      reclamoCercano("crear", String(lugar.longitude), String(lugar.latitude + 0.00018)).trim().split("\n").at(-1)!,
    );
  });

  test.afterAll(() => {
    if (reclamo) reclamoCercano("borrar", reclamo.usuarioId);
  });

  const aviso = (page: Page) => page.getByRole("main").getByRole("alert");

  test("si hay un reclamo de la misma categoría a menos de 30 m, lo avisa con Ver y adherir", async ({ page, context }) => {
    await context.setGeolocation(lugar);
    await irAlPaso3(page);

    await expect(aviso(page)).toContainText(/Ya hay un reclamo de bache a (19|20|21) m\./);
    const ver = aviso(page).getByRole("link", { name: "Ver y adherir" });
    await expect(ver).toHaveAttribute("href", `/reclamos/${reclamo.id}`);

    await ver.click();
    await expect(page.getByRole("heading", { level: 1, name: `Reclamo ${reclamo.id}` })).toBeVisible();
    await expect(page.getByRole("button", { name: "Yo también" })).toBeVisible();
  });

  test("Es otro, continuar sigue con el reclamo nuevo", async ({ page, context }) => {
    await context.setGeolocation(lugar);
    await irAlPaso3(page);

    await aviso(page).getByRole("button", { name: "Es otro, continuar" }).click();

    await expect(page.getByText("Paso 4 de 5")).toBeVisible();
  });
});
