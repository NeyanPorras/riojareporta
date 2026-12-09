import { loadEnvConfig } from "@next/env";
import { expect, test as preparar } from "@playwright/test";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Preparación de los tests de punta a punta: corre una vez antes que los demás (ver playwright.config.ts).
//
// 1. Carga las áreas y categorías iniciales, como `npm run db:seed`. Se puede correr siempre:
//    lo que ya existe no se toca.
// 2. Registra un vecino y guarda su sesión en `ARCHIVO_SESION_VECINO`. Los tests que necesitan
//    una sesión la reutilizan (ver `sesiones.ts`) en lugar de registrar su propio usuario.
//
// Las dos cosas se hacen llamando al código de la app desde acá, contra la base de DATABASE_URL,
// y no con pedidos HTTP. En producción (CI), Better Auth permite unos 3 registros y 3 ingresos
// cada 10 segundos, y ese límite solo cuenta los pedidos HTTP: así la preparación no le quita
// lugar a los tests que prueban registrarse o entrar desde la pantalla de ingreso.

// Playwright no lee los `.env`; se leen igual que en `npm run db:seed`.
loadEnvConfig(process.cwd());

// Cierra la conexión a la base una sola vez, cuando terminan los pasos de este worker.
preparar.afterAll(async () => {
  const { db } = await import("@/shared/db");
  await db.$client.end();
});

preparar("cargar los datos iniciales", async () => {
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  await cargarDatosIniciales(db);
});

preparar("registrar un vecino y guardar su sesión", async ({ page, baseURL }) => {
  const { auth } = await import("@/shared/auth");
  const { headers } = await auth.api.signUpEmail({
    body: {
      name: "Vecina de prueba",
      email: `e2e-vecina-${Date.now()}@ejemplo.com`,
      password: "una-clave-segura",
    },
    returnHeaders: true,
  });

  // La cookie sale firmada con BETTER_AUTH_SECRET, la misma clave que usa la app que se prueba.
  const [nombre, valor] = headers.getSetCookie()[0].split(";")[0].split("=");
  expect(nombre).toBe("better-auth.session_token");
  await page.context().addCookies([{ name: nombre, value: valor, url: baseURL! }]);
  await page.context().storageState({ path: ARCHIVO_SESION_VECINO });
});
