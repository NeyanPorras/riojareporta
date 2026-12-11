// Borra los usuarios (G10), las categorías y las áreas de prueba cuyo nombre empieza con `prefijo`.
// Primero los usuarios y las categorías: un área no se puede borrar mientras alguien la use. La usan
// `administracion-de-prueba.ts`, al terminar los tests, y `preparar-base.ts`, antes de empezar.
import { like } from "drizzle-orm";
import type { db as baseDeLaApp } from "@/shared/db";
import { area, categoria, usuario } from "@/shared/db/schema";

export async function borrarAdministracionDePrueba(db: typeof baseDeLaApp, prefijo: string) {
  await db.delete(usuario).where(like(usuario.nombre, `${prefijo}%`));
  await db.delete(categoria).where(like(categoria.nombre, `${prefijo}%`));
  await db.delete(area).where(like(area.nombre, `${prefijo}%`));
}
