import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// drizzle-kit corre fuera de Next.js: se cargan los `.env` igual que lo hace la app.
loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/shared/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  // Ignora las tablas internas de PostGIS, como spatial_ref_sys.
  extensionsFilters: ["postgis"],
});
