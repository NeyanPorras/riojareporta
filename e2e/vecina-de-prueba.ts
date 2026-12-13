// Crea y borra los vecinos de los recorridos completos (C1, C2 y C3). Lo corre `recorrido-de-prueba.ts` en un
// proceso aparte, con tsx, por lo mismo que `mis-reclamos-de-prueba.ts`.
//
//   node --import tsx e2e/vecina-de-prueba.ts crear        → imprime su id y su cookie como JSON
//   node --import tsx e2e/vecina-de-prueba.ts borrar <id> ...  → los borra con sus reclamos y sus adhesiones
//
// Cada proyecto (`celular` y `escritorio`) registra su propia vecina, sin reclamos: así su lista de
// "Mis reclamos" tiene solo el que crea el test. Usa la base de DATABASE_URL, que en la computadora
// es la de desarrollo: por eso borra al terminar.
import { loadEnvConfig } from "@next/env";
import { COOKIE_DE_SESION, PREFIJOS_CON_RECLAMOS, registrarConSesion } from "./registrar-de-prueba";

loadEnvConfig(process.cwd());

async function main() {
  // Se importan después de leer los `.env`: necesitan DATABASE_URL y BETTER_AUTH_SECRET al cargarse.
  const { inArray } = await import("drizzle-orm");
  const { db } = await import("@/shared/db");
  const { reclamo, usuario } = await import("@/shared/db/schema");
  const { auth } = await import("@/shared/auth");
  const [accion, ...argumentos] = process.argv.slice(2);
  try {
    if (accion === "crear") {
      // Los dos proyectos corren este script a la vez: el sufijo evita correos repetidos.
      const sufijo = Math.random().toString(36).slice(2, 8);
      const prefijo = `${PREFIJOS_CON_RECLAMOS.recorrido}-${sufijo}`;
      const vecina = await registrarConSesion(auth, "Vecina del recorrido", prefijo);
      console.log(JSON.stringify({ id: vecina.id, cookie: { name: COOKIE_DE_SESION, value: vecina.valor } }));
    } else if (accion === "borrar" && argumentos.length > 0) {
      // Las fotos y el historial se borran con el reclamo; las sesiones, con el usuario.
      await db.delete(reclamo).where(inArray(reclamo.usuarioId, argumentos));
      await db.delete(usuario).where(inArray(usuario.id, argumentos));
    } else {
      throw new Error("Uso: vecina-de-prueba.ts crear | borrar <id> ...");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
