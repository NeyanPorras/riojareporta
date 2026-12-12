import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resuelve el alias `@/` igual que tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    // Los tests de componentes (`.test.tsx`) eligen jsdom en su primera línea.
    include: ["src/**/*.test.{ts,tsx}"],
    // Los tests de integración necesitan la base de datos: se corren con `npm run test:int` (B8).
    exclude: ["src/**/*.int.test.ts"],
    // Reporte de cobertura (`npm run test:coverage`): qué parte del código ejecutan los tests unitarios.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/tests/**"],
      // `text` lo muestra en la terminal, `html` es para navegarlo y `json-summary` lo lee GitHub Actions.
      reporter: ["text", "html", "json-summary"],
    },
  },
});
