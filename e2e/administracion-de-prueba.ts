// Borra las categorías (G8), las áreas (G9) y los usuarios (G10) que crea `administracion.spec.ts`,
// y crea el usuario que ese archivo hace operador. Corre en un proceso aparte, con tsx, por lo mismo
// que `reclamos-de-prueba.ts`. Usa la base de DATABASE_URL: por eso borra al terminar.
//
//   node --import tsx e2e/administracion-de-prueba.ts usuario <nombre> <correo>
//   node --import tsx e2e/administracion-de-prueba.ts borrar <prefijo>
//
// Hoy la app no borra categorías ni áreas (solo las da de baja), así que se borran directo en la base.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { db } = await import("@/shared/db");
  const { borrarAdministracionDePrueba } = await import("./administracion-de-prueba-borrar");
  const { usuario } = await import("@/shared/db/schema");
  const [accion, primero, segundo] = process.argv.slice(2);
  try {
    if (accion === "borrar" && primero) {
      await borrarAdministracionDePrueba(db, primero);
    } else if (accion === "usuario" && primero && segundo) {
      // Un vecino que entró con Google, con el correo verificado: solo a esos se los puede hacer
      // operador (#115). El nombre empieza con el prefijo, así `borrar` lo encuentra.
      await db.insert(usuario).values({ id: crypto.randomUUID(), nombre: primero, email: segundo, emailVerificado: true });
    } else {
      throw new Error("Uso: administracion-de-prueba.ts usuario <nombre> <correo> | borrar <prefijo>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
