import nextEnv from "@next/env";
import { defineConfig } from "vitest/config";
import { urlBaseDeTests } from "./src/shared/db/tests/url-base-tests";

// Los tests de integración corren fuera de Next.js: se cargan los `.env` igual que lo hace la app.
// `@next/env` es CommonJS, y este archivo es un módulo ES: se importa por su export por defecto.
nextEnv.loadEnvConfig(process.cwd());
const urlTests = urlBaseDeTests(process.env);

// Tests de integración: `npm run test:int`, con la base levantada (`docker compose up -d`).
export default defineConfig({
  // Resuelve el alias `@/` igual que tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.int.test.ts"],
    // Crea la base de tests desde cero y le aplica las migraciones, una vez por corrida.
    globalSetup: ["./src/shared/db/tests/preparar-base.ts"],
    // `src/shared/db` se conecta a DATABASE_URL: en estos tests apunta a la base de tests.
    // Sin `SMTP_HOST` no se envía ningún correo, aunque el `.env` tenga la cuenta real (#115).
    env: { DATABASE_URL: urlTests, TEST_DATABASE_URL: urlTests, SMTP_HOST: "" },
    // Todos los archivos comparten la misma base: se corren de a uno para que no se pisen.
    fileParallelism: false,
  },
});
