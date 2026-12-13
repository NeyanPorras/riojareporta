import { expect, test, type Page } from "@playwright/test";
import { ESTILO_MAPA } from "@/shared/ui/mapa-config";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// La barra de pestañas de las pantallas del vecino (#138, docs/wireframes 2, 5 y 7): Mapa,
// Mis reclamos y Perfil, con la pestaña de la pantalla actual marcada.

test.use({ storageState: ARCHIVO_SESION_VECINO });

const barra = (page: Page) => page.getByRole("navigation", { name: "Secciones" });

test.beforeEach(async ({ page }) => {
  // El mapa de fondo es de OpenFreeMap. Se reemplaza por un estilo vacío, como en `mapa.spec.ts`.
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({ json: { version: 8, sources: {}, layers: [{ id: "fondo", type: "background" }] } }),
  );
});

test("se pasa de una pantalla a otra con las pestañas, y la actual se ve marcada", async ({ page }) => {
  await page.goto("/");
  await expect(barra(page).getByRole("link")).toHaveText(["Mapa", "Mis reclamos", "Perfil"]);
  await expect(barra(page).getByRole("link", { name: "Mapa" })).toHaveAttribute("aria-current", "page");

  await barra(page).getByRole("link", { name: "Mis reclamos" }).click();
  await expect(page).toHaveURL(/\/mis-reclamos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mis reclamos" })).toBeVisible();
  await expect(barra(page).getByRole("link", { name: "Mis reclamos" })).toHaveAttribute("aria-current", "page");
  // Al mapa se vuelve con la pestaña: la pantalla no repite un enlace "Volver al mapa" (wireframe 5).
  await expect(page.getByRole("link", { name: /Volver al mapa/ })).toHaveCount(0);

  await barra(page).getByRole("link", { name: "Perfil" }).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(page.getByRole("heading", { level: 1, name: "Perfil" })).toBeVisible();
  await expect(barra(page).getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page");
  await expect(barra(page).getByRole("link", { name: "Mapa" })).not.toHaveAttribute("aria-current");

  await barra(page).getByRole("link", { name: "Mapa" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "+ Nuevo reclamo" })).toBeVisible();
});

test("la barra queda abajo, sin tapar el botón + Nuevo reclamo del mapa", async ({ page }) => {
  await page.goto("/");
  const caja = (await barra(page).boundingBox())!;
  const boton = (await page.getByRole("link", { name: "+ Nuevo reclamo" }).boundingBox())!;
  const alto = page.viewportSize()!.height;

  expect(caja.y + caja.height).toBeCloseTo(alto, 0);
  expect(boton.y + boton.height).toBeLessThanOrEqual(caja.y);
});

test("los pasos del nuevo reclamo no muestran la barra", async ({ page }) => {
  await page.goto("/reclamos/nuevo");

  await expect(page.getByRole("heading", { level: 1, name: "Nuevo reclamo" })).toBeVisible();
  await expect(barra(page)).toHaveCount(0);
});
