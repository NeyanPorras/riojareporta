import { defineConfig, devices } from "@playwright/test";
import { DIRECCION_ALMACENAMIENTO } from "./e2e/almacenamiento-de-prueba-direccion";
import { DIRECCION_BANDEJA_DE_CORREO, VARIABLES_DE_CORREO_DE_PRUEBA } from "./e2e/correo-de-prueba-direccion";

// Tests de punta a punta (docs/pruebas.md). Se corren con `npm run test:e2e`.
const enCI = !!process.env.CI;
const direccion = "http://localhost:3000";

export default defineConfig({
  // Solo `e2e/`: sin esto, Playwright también toma los tests de Vitest (`*.test.ts`).
  testDir: "e2e",
  fullyParallel: true,
  // En CI, un `test.only` olvidado hace fallar la ejecución en lugar de saltear el resto.
  forbidOnly: enCI,
  retries: enCI ? 2 : 0,
  reporter: enCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: direccion,
    // Guarda el detalle de un test que falló y se reintentó, para verlo con `npx playwright show-trace`.
    trace: "on-first-retry",
  },
  // La app la usan vecinos desde el celular y operadores desde la computadora: se prueban los dos tamaños.
  // Ambos usan Chromium, así que alcanza con instalar un solo navegador.
  // `preparacion` corre antes que los demás: carga los datos iniciales y registra un vecino (e2e/sesion.setup.ts).
  // `administracion` corre al final, solo en la computadora: crea categorías y áreas, que aparecerían en
  // las pantallas que prueban los demás (ver e2e/administracion.spec.ts).
  projects: [
    { name: "preparacion", testMatch: /\.setup\.ts$/ },
    {
      name: "celular",
      use: { ...devices["Pixel 7"] },
      dependencies: ["preparacion"],
      testIgnore: /administracion\.spec\.ts$/,
    },
    {
      name: "escritorio",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["preparacion"],
      testIgnore: /administracion\.spec\.ts$/,
    },
    {
      name: "administracion",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["celular", "escritorio"],
      testMatch: /administracion\.spec\.ts$/,
    },
  ],
  // Playwright levanta la app antes de los tests. En la computadora usa `npm run dev`, o el que ya
  // esté corriendo; en CI usa la versión de producción, que hay que compilar antes con `npm run build` (B10).
  // Antes levanta el almacenamiento de fotos de prueba (e2e/almacenamiento-de-prueba.ts), que guarda
  // las fotos en memoria: así nunca se sube nada al bucket real ni hacen falta sus claves en GitHub
  // Actions. Algunos tests interceptan la subida (`simularAlmacenamiento`), y
  // los recorridos completos (C1, C2 y C3) la dejan llegar, para que `crearReclamo` encuentre la foto.
  // También levanta un servidor de correo de prueba (e2e/correo-de-prueba.ts), que recibe los correos de
  // la app y los guarda en memoria: nunca se envía uno de verdad (#115).
  webServer: [
    {
      command: "node --import tsx e2e/almacenamiento-de-prueba.ts",
      url: `${DIRECCION_ALMACENAMIENTO}/salud`,
      reuseExistingServer: !enCI,
    },
    {
      command: "node --import tsx e2e/correo-de-prueba.ts",
      url: `${DIRECCION_BANDEJA_DE_CORREO}/salud`,
      reuseExistingServer: !enCI,
    },
    {
      command: enCI ? "npm run start" : "npm run dev",
      url: direccion,
      reuseExistingServer: !enCI,
      timeout: 120_000,
      // La app firma las URLs de subida con estas claves falsas: el almacenamiento de prueba no las revisa.
      env: {
        ...VARIABLES_DE_CORREO_DE_PRUEBA,
        STORAGE_ENDPOINT: DIRECCION_ALMACENAMIENTO,
        STORAGE_REGION: "us-east-1",
        STORAGE_ACCESS_KEY_ID: "clave-de-prueba",
        STORAGE_SECRET_ACCESS_KEY: "secreto-de-prueba",
        STORAGE_BUCKET: "fotos",
        STORAGE_PUBLIC_URL: `${DIRECCION_ALMACENAMIENTO}/fotos`,
      },
    },
  ],
});
