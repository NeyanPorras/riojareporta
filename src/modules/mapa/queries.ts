import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/shared/db";
import type { PuntoGps } from "@/shared/db/punto-gps";
import { categoria, reclamo, type EstadoReclamo } from "@/shared/db/schema";

/**
 * Lo que necesita el mapa para dibujar un reclamo como pin (M3) y filtrarlo por categoría (M4).
 * Son datos públicos: no incluye quién hizo el reclamo. El detalle se consulta aparte (M5).
 */
export type ReclamoDelMapa = {
  id: number;
  ubicacion: PuntoGps;
  estado: EstadoReclamo;
  categoriaId: number;
  categoria: string;
};

/**
 * Reclamos que se muestran en el mapa público: todos menos los anulados por su vecino.
 * Con `categoriaId`, solo los de esa categoría. Ordenados por número de reclamo.
 */
export async function obtenerReclamosDelMapa(filtro: { categoriaId?: number } = {}): Promise<ReclamoDelMapa[]> {
  return db
    .select({
      id: reclamo.id,
      ubicacion: reclamo.ubicacion,
      estado: reclamo.estado,
      categoriaId: reclamo.categoriaId,
      categoria: categoria.nombre,
    })
    .from(reclamo)
    .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
    .where(
      and(
        ne(reclamo.estado, "anulado"),
        filtro.categoriaId === undefined ? undefined : eq(reclamo.categoriaId, filtro.categoriaId),
      ),
    )
    .orderBy(asc(reclamo.id));
}
