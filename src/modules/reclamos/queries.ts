import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/shared/db";
import { categoria, reclamoFoto } from "@/shared/db/schema";

/** Una categoría que el vecino puede elegir al hacer un reclamo. */
export type CategoriaParaReclamar = { id: number; nombre: string };

/**
 * Categorías que se ofrecen en el paso 1 del nuevo reclamo (R5): las activas, en el orden
 * en que se crearon. Las que un administrador dio de baja (G8) no se ofrecen.
 */
export async function obtenerCategoriasParaReclamar(): Promise<CategoriaParaReclamar[]> {
  return db
    .select({ id: categoria.id, nombre: categoria.nombre })
    .from(categoria)
    .where(eq(categoria.activa, true))
    .orderBy(asc(categoria.id));
}

/** Indica si existe una categoría activa con ese id: solo con esas se puede hacer un reclamo nuevo. */
export async function esCategoriaActiva(id: number): Promise<boolean> {
  const [encontrada] = await db
    .select({ id: categoria.id })
    .from(categoria)
    .where(and(eq(categoria.id, id), eq(categoria.activa, true)));
  return encontrada !== undefined;
}

/**
 * De los enlaces de fotos indicados, devuelve los que ya están en algún reclamo. La acción que crea
 * el reclamo (R4) la usa para que una foto ya publicada no se pueda reutilizar en otro.
 */
export async function enlacesDeFotosYaUsados(enlaces: readonly string[]): Promise<string[]> {
  if (enlaces.length === 0) return [];
  const usados = await db
    .selectDistinct({ url: reclamoFoto.url })
    .from(reclamoFoto)
    .where(inArray(reclamoFoto.url, [...enlaces]));
  return usados.map((foto) => foto.url);
}
