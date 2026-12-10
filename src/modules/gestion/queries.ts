import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import { db } from "@/shared/db";
import { adhesion, area, categoria, reclamo, type EstadoReclamo } from "@/shared/db/schema";

/** Una fila de la bandeja (pantalla 8): lo que muestra la tabla del wireframe. */
export type ReclamoDeLaBandeja = {
  id: number;
  categoriaId: number;
  categoria: string;
  /** El área que atiende la categoría: la bandeja del administrador muestra todas. */
  area: string;
  direccion: string | null;
  creadoEn: Date;
  adhesiones: number;
  estado: EstadoReclamo;
};

/**
 * Reclamos de la bandeja, sin los que su vecino anuló. Con un `areaId`, solo los de las categorías
 * que atiende esa área: es la bandeja del operador. Con `undefined`, los de todas las áreas: es la
 * bandeja del administrador, que no tiene área. Se pide explícito, para que olvidarse del área no
 * muestre todo por error.
 * Primero los que tienen más adhesiones; si empatan, el más antiguo primero, porque es el que lleva
 * más tiempo esperando.
 */
export async function obtenerBandejaDelArea(areaId: number | undefined): Promise<ReclamoDeLaBandeja[]> {
  const adhesiones = count(adhesion.id);
  return db
    .select({
      id: reclamo.id,
      categoriaId: reclamo.categoriaId,
      categoria: categoria.nombre,
      area: area.nombre,
      direccion: reclamo.direccion,
      creadoEn: reclamo.creadoEn,
      adhesiones,
      estado: reclamo.estado,
    })
    .from(reclamo)
    .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
    .innerJoin(area, eq(categoria.areaId, area.id))
    .leftJoin(adhesion, eq(adhesion.reclamoId, reclamo.id))
    .where(and(areaId === undefined ? undefined : eq(categoria.areaId, areaId), ne(reclamo.estado, "anulado")))
    .groupBy(reclamo.id, categoria.nombre, area.nombre)
    .orderBy(desc(adhesiones), asc(reclamo.creadoEn), asc(reclamo.id));
}

/** Nombre de un área, para mostrarle al operador de qué área es su bandeja. */
export async function obtenerNombreDelArea(areaId: number): Promise<string | undefined> {
  const [fila] = await db.select({ nombre: area.nombre }).from(area).where(eq(area.id, areaId));
  return fila?.nombre;
}
