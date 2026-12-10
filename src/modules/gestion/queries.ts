import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import { db } from "@/shared/db";
import { adhesion, categoria, reclamo, type EstadoReclamo } from "@/shared/db/schema";

/** Una fila de la bandeja del área (pantalla 8): lo que muestra la tabla del wireframe. */
export type ReclamoDeLaBandeja = {
  id: number;
  categoriaId: number;
  categoria: string;
  direccion: string | null;
  creadoEn: Date;
  adhesiones: number;
  estado: EstadoReclamo;
};

/**
 * Reclamos de un área para su bandeja: los de las categorías que atiende el área, sin los que su
 * vecino anuló. Primero los que tienen más adhesiones; si empatan, el más antiguo primero, porque
 * es el que lleva más tiempo esperando.
 * `areaId` es el área del operador: la pantalla la toma de su sesión (G3).
 */
export async function obtenerBandejaDelArea(areaId: number): Promise<ReclamoDeLaBandeja[]> {
  const adhesiones = count(adhesion.id);
  return db
    .select({
      id: reclamo.id,
      categoriaId: reclamo.categoriaId,
      categoria: categoria.nombre,
      direccion: reclamo.direccion,
      creadoEn: reclamo.creadoEn,
      adhesiones,
      estado: reclamo.estado,
    })
    .from(reclamo)
    .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
    .leftJoin(adhesion, eq(adhesion.reclamoId, reclamo.id))
    .where(and(eq(categoria.areaId, areaId), ne(reclamo.estado, "anulado")))
    .groupBy(reclamo.id, categoria.nombre)
    .orderBy(desc(adhesiones), asc(reclamo.creadoEn), asc(reclamo.id));
}
