// Borra los reclamos de prueba que quedaron de corridas anteriores, y a sus usuarios (#210). Cada
// script los borra al terminar su test, pero si una corrida se corta antes, quedan en la base de
// DATABASE_URL, que en la computadora es la de desarrollo. Se acumulaban de a cientos, todos en la
// bandeja del operador de prueba, que los muestra todos: con muchos tests a la vez tardaba más de lo
// que esperan los tests en dibujarse. Lo usa `preparar-base.ts`, antes de empezar.
//
// Son los usuarios que crean los scripts de prueba, con un id que empieza con "e2e-"
// (`bandeja-de-prueba.ts`, `reclamos-de-prueba.ts`, `mis-reclamos-de-prueba.ts` y
// `reclamo-cercano-de-prueba.ts`), y las vecinas que registran con su correo de prueba
// (`PREFIJOS_CON_RECLAMOS` de `registrar-de-prueba.ts`) para tener reclamos propios. No incluye a
// la vecina, el operador y el administrador que registra `preparar-base.ts`, ni a las vecinas que
// suben fotos.
import { inArray, like, or } from "drizzle-orm";
import type { db as baseDeLaApp } from "@/shared/db";
import { reclamo, usuario } from "@/shared/db/schema";
import { PREFIJOS_CON_RECLAMOS, patronDeCorreo } from "./registrar-de-prueba";

/** Los correos de las vecinas registradas que crean reclamos propios en los tests. */
const CORREOS_CON_RECLAMOS = Object.values(PREFIJOS_CON_RECLAMOS).map(patronDeCorreo);

/** Devuelve cuántos reclamos borró. */
export async function borrarReclamosDePruebaQueQuedaron(db: typeof baseDeLaApp): Promise<number> {
  const usuarios = await db
    .select({ id: usuario.id })
    .from(usuario)
    .where(or(like(usuario.id, "e2e-%"), ...CORREOS_CON_RECLAMOS.map((correo) => like(usuario.email, correo))));
  if (usuarios.length === 0) return 0;
  const ids = usuarios.map(({ id }) => id);
  // Las adhesiones, las fotos y el historial se borran con el reclamo; las sesiones, con el usuario
  // (`on delete cascade`).
  const borrados = await db.delete(reclamo).where(inArray(reclamo.usuarioId, ids)).returning({ id: reclamo.id });
  await db.delete(usuario).where(inArray(usuario.id, ids));
  return borrados.length;
}
