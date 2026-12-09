import { loadEnvConfig } from "@next/env";
import { expect, test as preparar } from "@playwright/test";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Preparación de los tests de punta a punta: corre una vez antes que los demás (ver playwright.config.ts).
//
// 1. Carga las áreas y categorías iniciales, como `npm run db:seed`. Se puede correr siempre:
//    lo que ya existe no se toca.
// 2. Registra un vecino y guarda su sesión en `ARCHIVO_SESION_VECINO`. Los tests que necesitan
//    una sesión la reutilizan (ver `sesiones.ts`).
//    Así se registra un solo usuario por corrida: en producción (CI), Better Auth permite
//    unos 3 registros cada 10 segundos.

preparar("cargar los datos iniciales", async () => {
  // Playwright no lee los `.env`; se leen igual que en `npm run db:seed`.
  loadEnvConfig(process.cwd());
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  try {
    await cargarDatosIniciales(db);
  } finally {
    await db.$client.end();
  }
});

preparar("registrar un vecino y guardar su sesión", async ({ page, baseURL }) => {
  const respuesta = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: {
      name: "Vecina de prueba",
      email: `e2e-vecina-${Date.now()}@ejemplo.com`,
      password: "una-clave-segura",
    },
  });
  expect(respuesta.ok()).toBe(true);
  await page.context().storageState({ path: ARCHIVO_SESION_VECINO });
});
