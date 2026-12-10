import { and, asc, count, eq, ne } from "drizzle-orm";
import { db } from "@/shared/db";
import { adhesion, categoria, reclamo, reclamoFoto, type EstadoReclamo } from "@/shared/db/schema";

/**
 * Lo que muestra la pantalla 3, Detalle de reclamo (M5). Son datos públicos, como los del mapa:
 * no incluye quién hizo el reclamo ni su descripción.
 */
export type DetalleDelReclamo = {
  id: number;
  categoria: string;
  estado: EstadoReclamo;
  /** `null` si el reclamo se cargó sin dirección. */
  direccion: string | null;
  /** Enlaces públicos de las fotos, en el orden en que se cargaron. */
  fotos: string[];
  /** Cantidad de vecinos que adhirieron ("Yo también"). */
  adhesiones: number;
};

/**
 * El detalle de un reclamo del mapa, o `undefined` si no existe o fue anulado por su vecino
 * (los anulados tampoco aparecen en el mapa).
 */
export async function obtenerDetalleDelReclamo(id: number): Promise<DetalleDelReclamo | undefined> {
  const [[fila], fotos, [{ adhesiones }]] = await Promise.all([
    db
      .select({
        id: reclamo.id,
        categoria: categoria.nombre,
        estado: reclamo.estado,
        direccion: reclamo.direccion,
      })
      .from(reclamo)
      .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
      .where(and(eq(reclamo.id, id), ne(reclamo.estado, "anulado"))),
    db
      .select({ url: reclamoFoto.url })
      .from(reclamoFoto)
      .where(eq(reclamoFoto.reclamoId, id))
      .orderBy(asc(reclamoFoto.id)),
    db.select({ adhesiones: count() }).from(adhesion).where(eq(adhesion.reclamoId, id)),
  ]);
  if (!fila) return undefined;
  return { ...fila, fotos: fotos.map((foto) => foto.url), adhesiones };
}
