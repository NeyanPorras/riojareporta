import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR } from "./sesiones";

// Pantalla 8, Bandeja (G3): la tabla muestra los reclamos del área y tocar una fila abre la gestión.
// También sus filtros por estado y categoría (G4) y el buscador por dirección (G5).
// Los reclamos se crean antes de los tests y se borran al final (ver `bandeja-de-prueba.ts`). Otros
// tests corren a la vez y crean sus propios reclamos, así que se buscan las filas por número.

type Datos = {
  usuarioId: string;
  reclamos: { conAdhesiones: number; sinAdhesiones: number; anulado: number; deOtraArea: number };
  categorias: { bache: number; alumbrado: number };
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

// Texto de la columna `columna` (contando desde 0) en todas las filas de la tabla.
const columna = (page: Page, indice: number) => page.locator(`tbody tr td:nth-child(${indice + 1})`).allTextContents();

/**
 * El buscador por dirección (G5), listo para escribir: visible y ya conectado a React. Si se escribe
 * antes, las letras quedan en el campo pero no se busca nada.
 */
async function buscadorListo(page: Page) {
  const buscador = page.getByLabel("Buscar por dirección");
  await expect(buscador).toBeVisible();
  await expect
    .poll(() => buscador.evaluate((campo) => Object.keys(campo).some((clave) => clave.startsWith("__reactProps"))))
    .toBe(true);
  return buscador;
}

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

    // Se toca el centro de la dirección, no el número, para comprobar que toda la fila es el enlace:
    // el clic le llega a lo que esté encima de la celda, y si no fuera el enlace, no se abriría nada.
    // `force` saltea el control de que la celda recibe el clic, que falla justamente porque el enlace
    // la cubre. Igual desplaza la página hasta la celda: con otros tests creando reclamos a la vez, en
    // el celular la fila puede quedar debajo de la pantalla, y un clic con `page.mouse` en una posición
    // calculada caía afuera (#152).
    await fila(page, id).getByRole("cell", { name: `Av. de prueba ${datos.usuarioId}` }).click({ force: true });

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

test.describe("filtros de la bandeja, con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("filtrar por estado deja solo los reclamos en ese estado, y \"Todos\" los vuelve a mostrar", async ({ page }) => {
    const { conAdhesiones, sinAdhesiones } = datos.reclamos;
    await page.goto("/bandeja");

    await page.getByLabel("Estado").selectOption({ label: "En proceso" });

    await expect(page).toHaveURL(/\/bandeja\?estado=en_proceso$/);
    await expect(fila(page, conAdhesiones)).toHaveCount(0);
    await expect(fila(page, sinAdhesiones)).toBeVisible();
    // Otros tests crean reclamos a la vez: se comprueba que todas las filas estén en proceso.
    expect(new Set(await columna(page, 5))).toStrictEqual(new Set(["En proceso"]));

    await page.getByLabel("Estado").selectOption({ label: "Todos" });

    await expect(page).toHaveURL(/\/bandeja$/);
    await expect(fila(page, conAdhesiones)).toBeVisible();
  });

  test("con el teclado, cada flecha cambia el estado y el foco sigue en el selector", async ({ page }) => {
    await page.goto("/bandeja");
    const estado = page.getByLabel("Estado");

    // Se espera a que se vea: mientras carga, Next.js mueve la pantalla a su lugar y el foco se perdería.
    await expect(estado).toBeVisible();
    await estado.focus();
    await page.keyboard.press("ArrowDown");

    await expect(page).toHaveURL(/\/bandeja\?estado=recibido$/);
    await expect(estado).toBeFocused();
    await expect(estado).toHaveValue("recibido");

    await page.keyboard.press("ArrowDown");

    await expect(page).toHaveURL(/\/bandeja\?estado=en_proceso$/);
    await expect(estado).toBeFocused();
    await expect(fila(page, datos.reclamos.sinAdhesiones)).toBeVisible();
  });

  test("mientras llega la tabla filtrada, al lado de los filtros dice Cargando…", async ({ page }) => {
    await page.goto("/bandeja");
    const estado = page.getByLabel("Estado");
    await expect(estado).toBeVisible();

    // Se demora la respuesta del servidor, como con una base lejos.
    let soltar = () => {};
    const demora = new Promise<void>((resolver) => (soltar = resolver));
    await page.route("**/bandeja?estado=en_proceso**", async (ruta) => {
      await demora;
      await ruta.continue();
    });

    await estado.selectOption("en_proceso");

    await expect(page.getByRole("status")).toHaveText("Cargando…");
    await expect(fila(page, datos.reclamos.sinAdhesiones)).toBeVisible();
    soltar();
    await expect(page.getByRole("status")).toHaveText("");
    await expect(page).toHaveURL(/\/bandeja\?estado=en_proceso$/);
  });

  test("buscar parte de una dirección filtra la tabla mientras se escribe, sin perder el foco", async ({ page }) => {
    const { conAdhesiones, sinAdhesiones } = datos.reclamos;
    await page.goto("/bandeja");
    const buscador = await buscadorListo(page);

    // En mayúsculas y sin el principio: busca en cualquier parte, sin distinguir mayúsculas.
    const buscado = `PRUEBA ${datos.usuarioId.toUpperCase()}`;
    await buscador.pressSequentially(buscado);

    await expect.poll(() => new URL(page.url()).searchParams.get("buscar")).toBe(buscado);
    await expect(fila(page, conAdhesiones)).toBeVisible();
    // El reclamo sin dirección no aparece al buscar.
    await expect(fila(page, sinAdhesiones)).toHaveCount(0);
    await expect(page.getByRole("table").getByRole("link")).toHaveCount(1);
    await expect(buscador).toBeFocused();
    await expect(buscador).toHaveValue(buscado);

    // Los otros filtros se suman a la búsqueda.
    await page.getByLabel("Estado").selectOption({ label: "En proceso" });
    await expect.poll(() => new URL(page.url()).searchParams.get("estado")).toBe("en_proceso");
    expect(new URL(page.url()).searchParams.get("buscar")).toBe(buscado);
    await expect(page.getByText("No hay reclamos con estos filtros.")).toBeVisible();

    await page.getByLabel("Estado").selectOption({ label: "Todos" });
    await buscador.clear();

    await expect(page).toHaveURL(/\/bandeja$/);
    await expect(fila(page, conAdhesiones)).toBeVisible();
    await expect(fila(page, sinAdhesiones)).toBeVisible();
  });

  test("lo que se sigue escribiendo mientras llega la tabla no se borra, ni siquiera un espacio", async ({ page }) => {
    await page.goto("/bandeja");
    const buscador = await buscadorListo(page);

    // Se demora la respuesta de la primera búsqueda, como con una base lejos.
    let soltar = () => {};
    const demora = new Promise<void>((resolver) => (soltar = resolver));
    await page.route("**/bandeja?buscar=Av.**", async (ruta) => {
      await demora;
      await ruta.continue();
    });

    await buscador.pressSequentially("Av.");
    await expect(page.getByRole("status")).toHaveText("Cargando…");
    // El operador sigue escribiendo antes de que llegue la tabla de "Av.".
    await buscador.press("Space");
    soltar();

    await expect(page.getByRole("status")).toHaveText("");
    await expect(buscador).toHaveValue("Av. ");
    await buscador.pressSequentially("de");
    await expect(buscador).toHaveValue("Av. de");
    await expect.poll(() => new URL(page.url()).searchParams.get("buscar")).toBe("Av. de");
  });

  test("una letra escrita mientras llega la tabla no se pierde", async ({ page }) => {
    await page.goto("/bandeja");
    const buscador = await buscadorListo(page);

    let soltar = () => {};
    const demora = new Promise<void>((resolver) => (soltar = resolver));
    // Next.js suma `_rsc` a la consulta: el patrón admite más parámetros después de la búsqueda.
    await page.route(/\/bandeja\?buscar=Av\.(&|$)/, async (ruta) => {
      await demora;
      await ruta.continue();
    });

    await buscador.pressSequentially("Av.");
    await expect(page.getByRole("status")).toHaveText("Cargando…");
    await buscador.press("d");
    soltar();
    // Se escribe la siguiente letra apenas llega la tabla de "Av.".
    await expect(page.getByRole("status")).toHaveText("");
    await buscador.pressSequentially("e");

    await expect(buscador).toHaveValue("Av.de");
    await expect.poll(() => new URL(page.url()).searchParams.get("buscar")).toBe("Av.de");
  });

  test("si se borra una letra mientras se busca, se busca lo que quedó", async ({ page }) => {
    await page.goto("/bandeja?buscar=Av.");
    const buscador = await buscadorListo(page);
    await expect(buscador).toHaveValue("Av.");

    // Se demora la búsqueda de "Av.d", así se borra la letra antes de que llegue su tabla.
    let soltar = () => {};
    const demora = new Promise<void>((resolver) => (soltar = resolver));
    await page.route(/\/bandeja\?buscar=Av\.d(&|$)/, async (ruta) => {
      await demora;
      await ruta.continue();
    });

    await buscador.press("End");
    await buscador.press("d");
    await expect(page.getByRole("status")).toHaveText("Cargando…");
    await buscador.press("Backspace");
    soltar();

    // Primero se espera a que termine de cargar: la tabla de "Av.d" llega y después la de "Av.".
    await expect(page.getByRole("status")).toHaveText("");
    await expect(buscador).toHaveValue("Av.");
    await expect.poll(() => new URL(page.url()).searchParams.get("buscar")).toBe("Av.");
  });

  test("tocar un total filtra por su estado, sin perder lo buscado, y lo deja marcado (#232)", async ({ page }) => {
    const { conAdhesiones, sinAdhesiones } = datos.reclamos;
    const buscado = `prueba ${datos.usuarioId}`;
    await page.goto(`/bandeja?buscar=${encodeURIComponent(buscado)}`);
    const totales = page.getByRole("navigation", { name: "Resumen de la bandeja" });
    const total = (estado: string) => totales.getByRole("link", { name: new RegExp(estado) });

    await total("En proceso").click();

    await expect.poll(() => new URL(page.url()).searchParams.get("estado")).toBe("en_proceso");
    expect(new URL(page.url()).searchParams.get("buscar")).toBe(buscado);
    await expect(page.getByLabel("Estado")).toHaveValue("en_proceso");
    await expect(page.getByLabel("Buscar por dirección")).toHaveValue(buscado);
    await expect(total("En proceso")).toHaveAttribute("aria-current", "page");
    await expect(total("Recibido")).not.toHaveAttribute("aria-current");
    // El reclamo en proceso no tiene dirección, así que con la búsqueda no aparece ninguno.
    await expect(page.getByText("No hay reclamos con estos filtros.")).toBeVisible();

    await total("Recibido").click();

    await expect.poll(() => new URL(page.url()).searchParams.get("estado")).toBe("recibido");
    await expect(fila(page, conAdhesiones)).toBeVisible();
    await expect(fila(page, sinAdhesiones)).toHaveCount(0);
    expect(new Set(await columna(page, 5))).toStrictEqual(new Set(["Recibido"]));
    await expect(total("Recibido")).toHaveAttribute("aria-current", "page");
  });

  test("elegir un estado justo después de escribir no pierde lo escrito", async ({ page }) => {
    const { sinAdhesiones } = datos.reclamos;
    await page.goto("/bandeja");
    const buscador = await buscadorListo(page);

    // Se elige el estado antes de que pase la espera del buscador: la búsqueda va igual.
    await buscador.fill(`de prueba ${datos.usuarioId}`);
    await page.getByLabel("Estado").selectOption({ label: "En proceso" });

    await expect.poll(() => new URL(page.url()).searchParams.get("estado")).toBe("en_proceso");
    expect(new URL(page.url()).searchParams.get("buscar")).toBe(`de prueba ${datos.usuarioId}`);
    await expect(buscador).toHaveValue(`de prueba ${datos.usuarioId}`);
    // El único reclamo con esa dirección está recibido, no en proceso.
    await expect(page.getByText("No hay reclamos con estos filtros.")).toBeVisible();
    await expect(fila(page, sinAdhesiones)).toHaveCount(0);
  });

  test("la búsqueda queda en la dirección: al recargar sigue escrita y filtrando", async ({ page }) => {
    const { conAdhesiones, sinAdhesiones } = datos.reclamos;
    await page.goto(`/bandeja?buscar=${encodeURIComponent(`de prueba ${datos.usuarioId}`)}`);

    const buscador = await buscadorListo(page);
    await expect(buscador).toHaveValue(`de prueba ${datos.usuarioId}`);
    await expect(fila(page, conAdhesiones)).toBeVisible();
    await expect(fila(page, sinAdhesiones)).toHaveCount(0);

    await buscador.fill(`no existe ${datos.usuarioId}`);
    await buscador.press("Enter");

    await expect(page.getByText("No hay reclamos con estos filtros.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Buscar por dirección")).toHaveValue(`no existe ${datos.usuarioId}`);
    await expect(page.getByText("No hay reclamos con estos filtros.")).toBeVisible();
  });

  test("una categoría de otra área en la dirección se ignora: no muestra sus reclamos", async ({ page }) => {
    await page.goto(`/bandeja?categoria=${datos.categorias.alumbrado}`);

    await expect(fila(page, datos.reclamos.conAdhesiones)).toBeVisible();
    await expect(fila(page, datos.reclamos.deOtraArea)).toHaveCount(0);
    await expect(page.getByLabel("Categoría")).toHaveValue("");
    // El operador de Mantenimiento vial solo puede elegir las categorías de su área.
    await expect(page.getByLabel("Categoría").getByRole("option")).toHaveText(["Todas", "Bache"]);
  });
});

test.describe("filtros de la bandeja, con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("filtrar por categoría deja solo los reclamos de esa categoría", async ({ page }) => {
    await page.goto("/bandeja");

    await page.getByLabel("Categoría").selectOption({ label: "Alumbrado" });

    await expect(page).toHaveURL(new RegExp(`/bandeja\\?categoria=${datos.categorias.alumbrado}$`));
    await expect(fila(page, datos.reclamos.conAdhesiones)).toHaveCount(0);
    await expect(fila(page, datos.reclamos.deOtraArea)).toBeVisible();
    expect(new Set(await columna(page, 1))).toStrictEqual(new Set(["Alumbrado"]));
  });

  test("los dos filtros juntos, desde la dirección, quedan elegidos al abrir la página", async ({ page }) => {
    await page.goto(`/bandeja?estado=en_proceso&categoria=${datos.categorias.bache}`);

    await expect(page.getByLabel("Estado")).toHaveValue("en_proceso");
    await expect(page.getByLabel("Categoría")).toHaveValue(String(datos.categorias.bache));
    await expect(fila(page, datos.reclamos.sinAdhesiones)).toBeVisible();
    await expect(fila(page, datos.reclamos.conAdhesiones)).toHaveCount(0);
    await expect(fila(page, datos.reclamos.deOtraArea)).toHaveCount(0);
  });
});

test.describe("con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  // `toBeVisible()` no alcanza: también pasa si el enlace quedó fuera de la pantalla (#227).
  for (const ancho of [360, 393]) {
    test(`en una pantalla de ${ancho} px, los enlaces de la barra entran sin deslizar al costado`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 740 });
      await page.goto("/bandeja");

      const barra = page.getByRole("navigation", { name: "Panel municipal" });
      for (const nombre of ["Administración", "Perfil"]) {
        const enlace = barra.getByRole("link", { name: nombre });
        await expect(enlace).toBeVisible();
        const caja = (await enlace.boundingBox())!;
        expect(caja.x, `"${nombre}" empieza dentro de la pantalla`).toBeGreaterThanOrEqual(0);
        expect(caja.x + caja.width, `"${nombre}" termina dentro de la pantalla`).toBeLessThanOrEqual(ancho);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    });
  }

  test("la tabla muestra los reclamos de todas las áreas, con su área", async ({ page }) => {
    await page.goto("/bandeja");

    await expect(page.getByRole("heading", { level: 1, name: "Reclamos de todas las áreas" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Área" })).toBeVisible();
    await expect(fila(page, datos.reclamos.conAdhesiones)).toContainText("Mantenimiento vial");
    await expect(fila(page, datos.reclamos.deOtraArea)).toContainText("Dirección General de Electromecánica");
    await expect(fila(page, datos.reclamos.anulado)).toHaveCount(0);
  });
});
