import { asc, eq } from "drizzle-orm";
import { db } from "@/shared/db";
import { categoria } from "@/shared/db/schema";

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
