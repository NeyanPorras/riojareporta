import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/shared/db";
import { adhesion, categoria, historialEstado, reclamo, reclamoFoto, type EstadoReclamo } from "@/shared/db/schema";
import type { EntradaDeMiHistorial } from "./rules";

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

/** Un reclamo en la lista de "Mis reclamos" (pantalla 5). */
export type MiReclamo = {
  id: number;
  categoria: string;
  estado: EstadoReclamo;
  creadoEn: Date;
  /** Enlace de la primera foto que eligió el vecino, para la miniatura; `null` si no tiene. */
  foto: string | null;
};

/**
 * Los reclamos de un vecino para "Mis reclamos" (R9), del más nuevo al más viejo, en todos sus
 * estados: también los anulados y rechazados, para que vea qué pasó con cada uno.
 */
export async function obtenerMisReclamos(usuarioId: string): Promise<MiReclamo[]> {
  // La primera foto es la de id más bajo: `crearReclamo` las guarda en el orden en que se eligieron.
  const primeraFoto = sql<string | null>`(
    select ${reclamoFoto.url} from ${reclamoFoto}
    where ${reclamoFoto.reclamoId} = ${reclamo.id}
    order by ${reclamoFoto.id}
    limit 1
  )`;
  return db
    .select({
      id: reclamo.id,
      categoria: categoria.nombre,
      estado: reclamo.estado,
      creadoEn: reclamo.creadoEn,
      foto: primeraFoto,
    })
    .from(reclamo)
    .innerJoin(categoria, eq(categoria.id, reclamo.categoriaId))
    .where(eq(reclamo.usuarioId, usuarioId))
    .orderBy(desc(reclamo.creadoEn), desc(reclamo.id));
}

/** Lo que muestra la pantalla 6, Detalle de mi reclamo (R10). */
export type DetalleDeMiReclamo = {
  id: number;
  categoria: string;
  estado: EstadoReclamo;
  /** `null` si el reclamo se cargó sin dirección. */
  direccion: string | null;
  /** `null` si el vecino no escribió una descripción. */
  descripcion: string | null;
  creadoEn: Date;
  /** Enlaces públicos de las fotos, en el orden en que se cargaron. */
  fotos: string[];
  /** Cantidad de vecinos que adhirieron ("Yo también"). */
  adhesiones: number;
  /** Los cambios de estado, del más viejo al más nuevo. */
  historial: EntradaDeMiHistorial[];
};

/**
 * Un reclamo del vecino para el detalle de mi reclamo (R10), o `undefined` si no existe o es de otro
 * vecino: así nadie ve el historial ni la descripción de un reclamo ajeno. A diferencia del detalle
 * público (pantalla 3), también abre los anulados, para que el vecino vea qué pasó con cada uno.
 */
export async function obtenerMiReclamo(id: number, usuarioId: string): Promise<DetalleDeMiReclamo | undefined> {
  const [[fila], fotos, [{ adhesiones }], historial] = await Promise.all([
    db
      .select({
        id: reclamo.id,
        categoria: categoria.nombre,
        estado: reclamo.estado,
        direccion: reclamo.direccion,
        descripcion: reclamo.descripcion,
        creadoEn: reclamo.creadoEn,
      })
      .from(reclamo)
      .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
      .where(and(eq(reclamo.id, id), eq(reclamo.usuarioId, usuarioId))),
    db.select({ url: reclamoFoto.url }).from(reclamoFoto).where(eq(reclamoFoto.reclamoId, id)).orderBy(asc(reclamoFoto.id)),
    db.select({ adhesiones: count() }).from(adhesion).where(eq(adhesion.reclamoId, id)),
    db
      .select({
        estadoNuevo: historialEstado.estadoNuevo,
        observacion: historialEstado.observacion,
        creadoEn: historialEstado.creadoEn,
      })
      .from(historialEstado)
      .where(eq(historialEstado.reclamoId, id))
      .orderBy(asc(historialEstado.creadoEn), asc(historialEstado.id)),
  ]);
  // Las fotos, las adhesiones y el historial se leen junto con el reclamo, para no esperar dos veces;
  // si el reclamo no es de este vecino, se descartan sin mostrarlos.
  if (!fila) return undefined;
  return { ...fila, fotos: fotos.map((foto) => foto.url), adhesiones, historial };
}
