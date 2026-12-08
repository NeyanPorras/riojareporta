import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resuelve el alias `@/` igual que tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Los tests de integración necesitan la base de datos: se corren con `npm run test:int` (B8).
    exclude: ["src/**/*.int.test.ts"],
  },
});
