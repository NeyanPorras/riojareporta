import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/shared/db";
import { SRID_GPS, type PuntoGps } from "@/shared/db/punto-gps";
import { reclamo, type EstadoReclamo } from "@/shared/db/schema";
import { ESTADOS_QUE_ACEPTAN_ADHESION } from "./rules";

/** Distancia máxima, en metros, para considerar que dos reclamos son del mismo problema. */
export const RADIO_DE_CERCANIA = 30;

// Margen en grados para el primer filtro, que usa el índice espacial de `ubicacion` (en grados).
// 0,001 grados son unos 111 m de latitud y unos 97 m de longitud en La Rioja: sobra para cubrir
// los 30 m. El segundo filtro mide en metros de verdad, con `geography`, que no usa ese índice.
const MARGEN_EN_GRADOS = 0.001;

/** Un reclamo cerca de donde el vecino quiere cargar uno nuevo (M8). Son datos públicos, como los del mapa. */
export type ReclamoCercano = {
  id: number;
  estado: EstadoReclamo;
  ubicacion: PuntoGps;
  /** Metros entre el reclamo y la ubicación consultada. */
  distancia: number;
};

/**
 * Reclamos de la misma categoría a 30 m o menos de `ubicacion`, para avisarle al vecino que
 * quizá ya está reportado y puede adherir en lugar de duplicarlo (M9). Solo los que aceptan
 * adhesiones (recibidos o en proceso), del más cercano al más lejano. Con `excluirUsuarioId`, deja
 * afuera los reclamos de ese usuario: el vecino no puede adherir a los suyos (#162).
 */
export async function obtenerReclamosCercanos(consulta: {
  ubicacion: PuntoGps;
  categoriaId: number;
  excluirUsuarioId?: string;
}): Promise<ReclamoCercano[]> {
  const { x, y } = consulta.ubicacion;
  const punto = sql`ST_SetSRID(ST_MakePoint(${x}::double precision, ${y}::double precision), ${SRID_GPS}::integer)`;
  const distancia = sql<number>`ST_Distance(${reclamo.ubicacion}::geography, ${punto}::geography)`.mapWith(Number);

  return db
    .select({ id: reclamo.id, estado: reclamo.estado, ubicacion: reclamo.ubicacion, distancia })
    .from(reclamo)
    .where(
      and(
        eq(reclamo.categoriaId, consulta.categoriaId),
        // Solo los que aceptan adhesiones (M6): el aviso de M9 ofrece adherir en lugar de duplicar.
        // Un reclamo resuelto, rechazado o anulado en el mismo lugar no evita cargar uno nuevo.
        inArray(reclamo.estado, [...ESTADOS_QUE_ACEPTAN_ADHESION]),
        consulta.excluirUsuarioId === undefined ? undefined : ne(reclamo.usuarioId, consulta.excluirUsuarioId),
        sql`ST_DWithin(${reclamo.ubicacion}, ${punto}, ${MARGEN_EN_GRADOS}::double precision)`,
        sql`ST_DWithin(${reclamo.ubicacion}::geography, ${punto}::geography, ${RADIO_DE_CERCANIA}::double precision)`,
      ),
    )
    .orderBy(asc(distancia), asc(reclamo.id));
}
