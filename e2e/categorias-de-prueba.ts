// Borra las categorías que crea `administracion.spec.ts` (G8). Corre en un proceso aparte, con tsx,
// por lo mismo que `reclamos-de-prueba.ts`. Usa la base de DATABASE_URL: por eso borra al terminar.
//
//   node --import tsx e2e/categorias-de-prueba.ts borrar <prefijo>
//
// Hoy la app no borra categorías (solo las da de baja), así que se borran directo en la base.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { db } = await import("@/shared/db");
  const { categoria } = await import("@/shared/db/schema");
  const { like } = await import("drizzle-orm");
  const [accion, prefijo] = process.argv.slice(2);
  try {
    if (accion === "borrar" && prefijo) {
      await db.delete(categoria).where(like(categoria.nombre, `${prefijo}%`));
    } else {
      throw new Error("Uso: categorias-de-prueba.ts borrar <prefijo>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
