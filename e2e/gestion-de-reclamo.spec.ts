import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { AVISO_SIN_MAPA, ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { ARCHIVO_SESION_ADMINISTRADOR, ARCHIVO_SESION_OPERADOR, ARCHIVO_SESION_VECINO } from "./sesiones";
import { comprobarTextosDelMapaEnEspanol } from "./textos-del-mapa";
import { esperarQueNoSeSuperpongan } from "./superposicion";

// Pantalla 9, Gestión de reclamo (G6): los datos del reclamo, sus fotos, la ubicación y el historial,
// y el formulario para cambiar el estado (G7).
// Usa los reclamos de prueba de la bandeja (ver `bandeja-de-prueba.ts`): el operador es del área de
// Bache, y el reclamo de Alumbrado es de otra área.

type Datos = {
  usuarioId: string;
  reclamos: { conAdhesiones: number; sinAdhesiones: number; anulado: number; deOtraArea: number };
};

function bandejaDePrueba(...argumentos: string[]): string {
  return execFileSync(process.execPath, ["--import", "tsx", "e2e/bandeja-de-prueba.ts", ...argumentos], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

// PNG de 1 x 1 píxel, para responder a las fotos de prueba.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let datos: Datos;

test.beforeAll(() => {
  datos = JSON.parse(bandejaDePrueba("crear").trim().split("\n").at(-1)!);
});

test.afterAll(() => {
  if (datos) bandejaDePrueba("borrar", datos.usuarioId);
});

test.beforeEach(async ({ page }) => {
  // Las fotos de prueba apuntan a un almacenamiento que no existe: se responden con una imagen.
  await page.route("https://almacenamiento.e2e.test/**", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "image/png", body: PNG }),
  );
});

/** El valor de un dato del reclamo, por su nombre (por ejemplo, "Estado"). */
const dato = (page: Page, nombre: string) =>
  page.locator("dt", { hasText: new RegExp(`^${nombre}$`) }).locator("xpath=following-sibling::dd[1]");

const historial = (page: Page) => page.getByRole("list", { name: "Historial" }).getByRole("listitem");

// Fecha y hora como las muestra el historial: "12/03/2026 10:41".
const FECHA_Y_HORA = String.raw`\d{2}/\d{2}/\d{4} \d{2}:\d{2}`;

/** Un reclamo recibido nuevo, para cambiarle el estado sin tocar los que miran los demás tests. */
function reclamoRecibido(): number {
  return JSON.parse(bandejaDePrueba("recibido", datos.usuarioId).trim().split("\n").at(-1)!).id;
}

const noEncontrado = (page: Page) => page.getByRole("heading", { name: "No encontramos ese reclamo" });

test.describe("con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("desde la bandeja, abre el reclamo con sus fotos, la ubicación, la descripción y el historial", async ({ page }) => {
    const id = datos.reclamos.conAdhesiones;
    await page.goto("/bandeja");
    await page.getByRole("link", { name: `Reclamo ${id}`, exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`/bandeja/${id}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Reclamo ${id} · Bache · 2 adhesiones`);

    const fotos = page.getByRole("list", { name: "Fotos del reclamo" }).getByRole("img");
    await expect(fotos).toHaveCount(2);
    await expect(fotos.first()).toHaveAccessibleName("Foto 1 de 2");
    await expect(fotos.first()).toHaveAttribute("src", `https://almacenamiento.e2e.test/fotos/${datos.usuarioId}/bandeja-primera.jpg`);

    await expect(page.getByRole("region", { name: "Mapa con la ubicación del reclamo" })).toBeVisible();
    await comprobarTextosDelMapaEnEspanol(page);
    // El pin marca dónde está, pero no es un enlace: ya se está en la gestión de ese reclamo.
    await expect(page.getByRole("img", { name: `Reclamo ${id}: Bache, Recibido` })).toBeVisible();
    await expect(page.getByRole("link", { name: `Reclamo ${id}: Bache, Recibido` })).toHaveCount(0);
    await expect(page.getByText(`📍 Av. de prueba ${datos.usuarioId}`)).toBeVisible();
    await expect(page.getByText("Pozo grande frente a la plaza.")).toBeVisible();

    await expect(dato(page, "Estado")).toHaveText("Recibido");
    await expect(dato(page, "Área")).toHaveText("Mantenimiento vial");
    await expect(dato(page, "Fecha")).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);

    await expect(historial(page)).toHaveCount(1);
    await expect(historial(page)).toHaveText([new RegExp(`^Recibido · ${FECHA_Y_HORA}$`)]);
  });

  test("si el mapa no se puede cargar, el aviso no tapa el pin del reclamo", async ({ page }) => {
    // El mapa se centra en el reclamo, así que su pin queda en el medio.
    const id = datos.reclamos.conAdhesiones;
    await page.route(ESTILO_MAPA, (ruta) => ruta.abort());
    await page.goto(`/bandeja/${id}`);

    const aviso = page.getByRole("alert").filter({ hasText: AVISO_SIN_MAPA });
    await expect(aviso).toBeVisible();
    await expect(page.getByRole("img", { name: `Reclamo ${id}: Bache, Recibido` })).toBeVisible();
    await esperarQueNoSeSuperpongan(aviso, page.getByRole("img", { name: `Reclamo ${id}: Bache, Recibido` }));
    await esperarQueNoSeSuperpongan(aviso, page.locator("summary.maplibregl-ctrl-attrib-button"));
  });

  test("el historial muestra cada cambio con quién lo hizo y la observación", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.sinAdhesiones}`);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Reclamo ${datos.reclamos.sinAdhesiones} · Bache · Sin adhesiones`,
    );
    await expect(historial(page)).toHaveText([
      new RegExp(`^Recibido · ${FECHA_Y_HORA}$`),
      new RegExp(`^En proceso · ${FECHA_Y_HORA} · operador Operador de prueba · "Se asignó cuadrilla"$`),
    ]);
  });

  test("un reclamo sin fotos, dirección ni descripción lo dice", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.sinAdhesiones}`);

    await expect(page.getByText("Este reclamo no tiene fotos.")).toBeVisible();
    await expect(page.getByText("📍 Sin dirección cargada")).toBeVisible();
    await expect(page.getByText("El vecino no escribió una descripción.")).toBeVisible();
    await expect(dato(page, "Estado")).toHaveText("En proceso");
  });

  test("vuelve a la bandeja con el enlace del encabezado", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.conAdhesiones}`);
    await page.getByRole("link", { name: "← Bandeja" }).click();

    await expect(page).toHaveURL(/\/bandeja$/);
  });

  test("no abre un reclamo de otra área, uno anulado ni una dirección sin un número válido", async ({ page }) => {
    for (const valor of [datos.reclamos.deOtraArea, datos.reclamos.anulado, "abc", "99999999999"]) {
      await page.goto(`/bandeja/${valor}`);
      await expect(noEncontrado(page)).toBeVisible();
    }
    await page.getByRole("link", { name: "Volver a la bandeja" }).click();
    await expect(page).toHaveURL(/\/bandeja$/);
  });
});

test.describe("con la sesión de un administrador", () => {
  test.use({ storageState: ARCHIVO_SESION_ADMINISTRADOR });

  test("abre reclamos de cualquier área", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.deOtraArea}`);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Reclamo ${datos.reclamos.deOtraArea} · Alumbrado · Sin adhesiones`,
    );
    await expect(dato(page, "Área")).toHaveText("Dirección General de Electromecánica");
  });
});

test.describe("con la sesión de un vecino", () => {
  test.use({ storageState: ARCHIVO_SESION_VECINO });

  test("no puede abrir la gestión: vuelve al mapa", async ({ page }) => {
    await page.goto(`/bandeja/${datos.reclamos.conAdhesiones}`);

    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("cambiar el estado, con la sesión de un operador", () => {
  test.use({ storageState: ARCHIVO_SESION_OPERADOR });

  test("pasa el reclamo a En proceso con una observación, y se ve en los datos y en el historial", async ({ page }) => {
    const id = reclamoRecibido();
    await page.goto(`/bandeja/${id}`);
    const estado = page.getByLabel("Nuevo estado");
    await expect(estado.getByRole("option")).toHaveText(["En proceso", "Resuelto", "Rechazado"]);

    await estado.selectOption("En proceso");
    await page.getByLabel("Observación").fill("Se asignó cuadrilla");
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await expect(page.getByRole("status")).toHaveText("El reclamo pasó a En proceso.");
    await expect(dato(page, "Estado")).toHaveText("En proceso");
    await expect(historial(page)).toHaveText([
      new RegExp(`^Recibido · ${FECHA_Y_HORA}$`),
      new RegExp(`^En proceso · ${FECHA_Y_HORA} · operador Operador de prueba · "Se asignó cuadrilla"$`),
    ]);
    // El formulario queda limpio, con los estados a los que puede pasar ahora.
    await expect(estado.getByRole("option")).toHaveText(["Resuelto", "Rechazado"]);
    await expect(page.getByLabel("Observación")).toHaveValue("");

    // El cambio quedó guardado: al volver a abrir la pantalla, sigue igual.
    await page.reload();
    await expect(dato(page, "Estado")).toHaveText("En proceso");
    await expect(historial(page)).toHaveCount(2);
  });

  test("para rechazar pide el motivo; con el motivo, lo rechaza y el estado ya no se puede cambiar", async ({ page }) => {
    const id = reclamoRecibido();
    await page.goto(`/bandeja/${id}`);
    const observacion = page.getByLabel("Observación");

    await page.getByLabel("Nuevo estado").selectOption("Rechazado");
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await expect(page.getByText("Para rechazar el reclamo, escribí el motivo.")).toBeVisible();
    await expect(observacion).toHaveAttribute("aria-invalid", "true");
    // No se guardó nada, y lo elegido sigue elegido.
    await expect(page.getByLabel("Nuevo estado")).toHaveValue("rechazado");
    await expect(dato(page, "Estado")).toHaveText("Recibido");
    await expect(historial(page)).toHaveCount(1);

    await observacion.fill("No es en la vía pública.");
    await page.getByRole("button", { name: "Guardar cambio" }).click();

    await expect(page.getByRole("status")).toHaveText("El reclamo pasó a Rechazado.");
    await expect(dato(page, "Estado")).toHaveText("Rechazado");
    await expect(historial(page).last()).toHaveText(
      new RegExp(`^Rechazado · ${FECHA_Y_HORA} · operador Operador de prueba · "No es en la vía pública."$`),
    );
    await expect(page.getByText("Este reclamo ya está Rechazado: su estado no se puede cambiar.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar cambio" })).toHaveCount(0);
  });
});
