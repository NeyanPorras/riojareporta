import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error(
    "Falta la variable DATABASE_URL. Copiá `.env.example` a `.env` (ver la sección Desarrollo local del README).",
  );
}

// En desarrollo, Next.js vuelve a cargar los módulos en cada cambio. Se guarda el pool
// en `globalThis` para reutilizarlo y no abrir conexiones nuevas cada vez.
const globalConPool = globalThis as typeof globalThis & { pool?: Pool };
const pool = globalConPool.pool ?? new Pool({ connectionString: url });
if (process.env.NODE_ENV !== "production") {
  globalConPool.pool = pool;
}

export const db = drizzle(pool, { schema });
