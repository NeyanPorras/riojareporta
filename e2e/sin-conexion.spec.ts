import { expect, test, type Page } from "@playwright/test";

// B13: la app ya visitada (o instalada) abre aunque no haya conexión, con un aviso de "sin conexión".

// Abre la app con conexión y espera a que el service worker esté activo y controle la página.
async function abrirConServiceWorker(page: Page) {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

test("sin conexión, la app abre y muestra el aviso", async ({ page, context }) => {
  await abrirConServiceWorker(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Revisá tu conexión");
  await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
});

test("sin conexión, cualquier página de la app muestra el aviso", async ({ page, context }) => {
  await abrirConServiceWorker(page);

  await context.setOffline(true);
  await page.goto("/mis-reclamos");

  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  // La dirección no cambia: al volver la conexión se recarga la página que se quiso abrir.
  expect(new URL(page.url()).pathname).toBe("/mis-reclamos");
});

test("cuando vuelve la conexión, la página se carga sola", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();

  await context.setOffline(false);

  // La página prueba la conexión al recibir el aviso del navegador y, si todavía no anda, cada 3 segundos.
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible({ timeout: 10_000 });
});

test("si la red vuelve pero el servidor todavía no responde, sigue probando hasta que responde", async ({
  page,
  context,
}) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  // Las primeras pruebas de conexión fallan, como cuando el celular ya dice "conectado"
  // pero internet todavía no anda.
  let pruebasFallidas = 0;
  await page.route("**/icons/icon.svg", async (ruta) => {
    if (pruebasFallidas < 2) {
      pruebasFallidas++;
      return ruta.abort("internetdisconnected");
    }
    return ruta.continue();
  });

  await context.setOffline(false);

  // Mientras el servidor no responde, sigue el aviso: no recarga en vano.
  await expect.poll(() => pruebasFallidas).toBe(1);
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  // Cuando responde, carga la página.
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible({ timeout: 15_000 });
  expect(pruebasFallidas).toBe(2);
});

test("sin conexión, Reintentar no recarga y avisa que todavía no hay conexión", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  // Una marca en la página: si se recargara, se perdería.
  await page.evaluate(() => document.body.setAttribute("data-marca", "sin-recargar"));
  const estado = page.getByRole("status");

  // La segunda vez también avisa: vuelve a decir "Probando…" antes de repetir el resultado (#234).
  for (let vez = 0; vez < 2; vez++) {
    await page.getByRole("button", { name: "Reintentar" }).click();

    await expect(estado).toHaveText("Probando…");
    await expect(estado).toContainText("Todavía no hay conexión.");
  }
  await expect(page.locator("body")).toHaveAttribute("data-marca", "sin-recargar");
});

test("con la conexión de vuelta, Reintentar carga la página que se quiso abrir", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.goto("/?categoria=1");
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  // La página cree que sigue sin red, así que no se recarga sola: si carga, es por el botón.
  await page.evaluate(() => Object.defineProperty(navigator, "onLine", { get: () => false }));
  await context.setOffline(false);

  await page.getByRole("button", { name: "Reintentar" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("?categoria=1");
});

test("si el servidor no contesta nunca, Reintentar no se queda probando", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.clock.install();
  await page.reload();
  // Con mala señal, el pedido puede quedar sin respuesta ni error.
  await page.route("**/icons/icon.svg", () => {});
  await context.setOffline(false);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("status")).toHaveText("Probando…");

  await page.clock.runFor(11_000);

  await expect(page.getByRole("status")).toContainText("Todavía no hay conexión.");
});

test("al volver la conexión, recarga una sola vez aunque la página tarde en llegar", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  // La página tarda más que los 3 segundos entre una prueba de conexión y la siguiente.
  let recargas = 0;
  await context.route("/", async (ruta) => {
    recargas++;
    await new Promise((listo) => setTimeout(listo, 7_000));
    await ruta.continue().catch(() => {}); // Si se recargó otra vez, este pedido ya se canceló.
  });

  await context.setOffline(false);

  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible({ timeout: 15_000 });
  expect(recargas).toBe(1);
});

test("si se detiene la recarga, Reintentar vuelve a cargar la página", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  const navegador = await context.newCDPSession(page);
  // La primera recarga no llega nunca; la siguiente sí.
  let recargas = 0;
  await context.route("/", async (ruta) => {
    recargas++;
    if (recargas > 1) await ruta.continue();
  });
  await context.setOffline(false);
  await expect.poll(() => recargas, { timeout: 10_000 }).toBe(1);

  // Como tocar la ✕ del navegador mientras carga. Con `window.stop()`, Playwright a veces queda esperando.
  await navegador.send("Page.stopLoading");
  await page.getByRole("button", { name: "Reintentar" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible({ timeout: 10_000 });
  expect(recargas).toBe(2);
});

test("si se detiene la recarga y se corta la red, después del aviso la página se carga sola", async ({ page, context }) => {
  await abrirConServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
  const navegador = await context.newCDPSession(page);
  // La primera recarga no llega nunca; la siguiente sí.
  let recargas = 0;
  await context.route("/", async (ruta) => {
    recargas++;
    if (recargas > 1) await ruta.continue();
  });
  await context.setOffline(false);
  await expect.poll(() => recargas, { timeout: 10_000 }).toBe(1);
  await navegador.send("Page.stopLoading");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("status")).toContainText("La página se va a cargar sola cuando vuelva.");

  await context.setOffline(false);

  // El aviso lo promete: sin tocar nada más, carga.
  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible({ timeout: 10_000 });
});

test("con conexión, las páginas se piden a la red y no se muestra el aviso", async ({ page }) => {
  await abrirConServiceWorker(page);

  await page.reload();

  await expect(page.getByRole("heading", { level: 1, name: "RiojaReporta" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toHaveCount(0);
});
