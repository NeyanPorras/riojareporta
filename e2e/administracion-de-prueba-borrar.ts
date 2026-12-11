// Borra las categorías y las áreas de prueba cuyo nombre empieza con `prefijo`. Primero las
// categorías: un área no se puede borrar mientras alguna categoría la use. La usan
// `administracion-de-prueba.ts`, al terminar los tests, y `preparar-base.ts`, antes de empezar.
import { like } from "drizzle-orm";
import type { db as baseDeLaApp } from "@/shared/db";
import { area, categoria } from "@/shared/db/schema";

export async function borrarAdministracionDePrueba(db: typeof baseDeLaApp, prefijo: string) {
  await db.delete(categoria).where(like(categoria.nombre, `${prefijo}%`));
  await db.delete(area).where(like(area.nombre, `${prefijo}%`));
}
