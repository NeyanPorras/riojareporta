// Borra las categorías (G8) y las áreas (G9) que crea `administracion.spec.ts`. Corre en un proceso
// aparte, con tsx, por lo mismo que `reclamos-de-prueba.ts`. Usa la base de DATABASE_URL: por eso
// borra al terminar.
//
//   node --import tsx e2e/administracion-de-prueba.ts borrar <prefijo>
//
// Hoy la app no borra categorías ni áreas (solo las da de baja), así que se borran directo en la base.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { db } = await import("@/shared/db");
  const { borrarAdministracionDePrueba } = await import("./administracion-de-prueba-borrar");
  const [accion, prefijo] = process.argv.slice(2);
  try {
    if (accion === "borrar" && prefijo) {
      await borrarAdministracionDePrueba(db, prefijo);
    } else {
      throw new Error("Uso: administracion-de-prueba.ts borrar <prefijo>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
