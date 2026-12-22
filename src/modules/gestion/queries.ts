import { and, asc, count, desc, eq, ne, or, sql, type SQLWrapper } from "drizzle-orm";
import { db } from "@/shared/db";
import type { PuntoGps } from "@/shared/db/punto-gps";
import {
  adhesion,
  area,
  categoria,
  historialEstado,
  reclamo,
  reclamoFoto,
  usuario,
  type EstadoReclamo,
} from "@/shared/db/schema";
import { LETRAS_A_CAMBIAR, LETRAS_CAMBIADAS, patronDeLaBusqueda } from "./busqueda";
import type { EntradaDelHistorial, EstadoDeLaBandeja, FiltroDeLaBandeja } from "./rules";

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
 * Con `filtro`, solo los del estado o la categoría elegidos en la pantalla (G4), y los que tienen lo
 * buscado en cualquier parte de la dirección, sin distinguir mayúsculas ni tildes (G5). Un reclamo
 * sin dirección no aparece al buscar. El filtro se suma al área: nunca trae reclamos de otra.
 * Primero los que tienen más adhesiones; si empatan, el más antiguo primero, porque es el que lleva
 * más tiempo esperando.
 */
export async function obtenerBandejaDelArea(
  areaId: number | undefined,
  filtro: FiltroDeLaBandeja = {},
): Promise<ReclamoDeLaBandeja[]> {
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
    .where(
      and(
        areaId === undefined ? undefined : eq(categoria.areaId, areaId),
        ne(reclamo.estado, "anulado"),
        filtro.estado === undefined ? undefined : eq(reclamo.estado, filtro.estado),
        filtro.categoriaId === undefined ? undefined : eq(reclamo.categoriaId, filtro.categoriaId),
        filtro.direccion === undefined ? undefined : direccionContiene(filtro.direccion),
      ),
    )
    .groupBy(reclamo.id, categoria.nombre, area.nombre)
    .orderBy(desc(adhesiones), asc(reclamo.creadoEn), asc(reclamo.id));
}

/**
 * Cuántos reclamos hay en cada estado de la bandeja (#232): los del área del operador, o los de todas
 * si es el administrador (`areaId` sin valor). No cuenta los anulados, que la bandeja no muestra, ni
 * mira los filtros: los totales dicen cuánto trabajo hay, filtre lo que filtre.
 */
export async function contarReclamosPorEstado(areaId: number | undefined): Promise<Record<EstadoDeLaBandeja, number>> {
  const filas = await db
    .select({ estado: reclamo.estado, cantidad: count() })
    .from(reclamo)
    .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
    .where(and(areaId === undefined ? undefined : eq(categoria.areaId, areaId), ne(reclamo.estado, "anulado")))
    .groupBy(reclamo.estado);
  const totales = { recibido: 0, en_proceso: 0, resuelto: 0, rechazado: 0 };
  for (const { estado, cantidad } of filas) if (estado !== "anulado") totales[estado] = cantidad;
  return totales;
}

/**
 * Una dirección como se compara al buscar: en minúsculas y sin tildes (ver `LETRAS_A_CAMBIAR`).
 * Se exporta para probarla también con una base que no pasa a minúscula las letras con tilde.
 */
export function direccionParaBuscar(direccion: SQLWrapper) {
  return sql`translate(lower(${direccion}), ${LETRAS_A_CAMBIAR}, ${LETRAS_CAMBIADAS})`;
}

// La dirección del reclamo contiene lo buscado (`patronDeLaBusqueda`).
function direccionContiene(texto: string) {
  return sql`${direccionParaBuscar(reclamo.direccion)} like ${patronDeLaBusqueda(texto)}`;
}

/** Lo que muestra la pantalla 9, Gestión de reclamo (G6). No incluye quién hizo el reclamo. */
export type ReclamoParaGestionar = {
  id: number;
  categoria: string;
  /** El área que atiende la categoría. */
  area: string;
  estado: EstadoReclamo;
  descripcion: string | null;
  /** `null` si el reclamo se cargó sin dirección. */
  direccion: string | null;
  ubicacion: PuntoGps;
  creadoEn: Date;
  adhesiones: number;
  /** Enlaces públicos de las fotos, en el orden en que se cargaron. */
  fotos: string[];
  /** Los cambios de estado, del más viejo al más nuevo. */
  historial: EntradaDelHistorial[];
};

/**
 * Un reclamo para gestionarlo, o `undefined` si no existe, si su vecino lo anuló o si es de otra
 * área: con un `areaId`, solo se abren los de las categorías de esa área, como en la bandeja.
 * Con `undefined` (el administrador), los de todas.
 */
export async function obtenerReclamoParaGestionar(
  id: number,
  areaId: number | undefined,
): Promise<ReclamoParaGestionar | undefined> {
  const [[fila], fotos, [{ adhesiones }], historial] = await Promise.all([
    db
      .select({
        id: reclamo.id,
        categoria: categoria.nombre,
        area: area.nombre,
        estado: reclamo.estado,
        descripcion: reclamo.descripcion,
        direccion: reclamo.direccion,
        ubicacion: reclamo.ubicacion,
        creadoEn: reclamo.creadoEn,
      })
      .from(reclamo)
      .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
      .innerJoin(area, eq(categoria.areaId, area.id))
      .where(
        and(
          eq(reclamo.id, id),
          ne(reclamo.estado, "anulado"),
          areaId === undefined ? undefined : eq(categoria.areaId, areaId),
        ),
      ),
    db.select({ url: reclamoFoto.url }).from(reclamoFoto).where(eq(reclamoFoto.reclamoId, id)).orderBy(asc(reclamoFoto.id)),
    db.select({ adhesiones: count() }).from(adhesion).where(eq(adhesion.reclamoId, id)),
    db
      .select({
        estadoAnterior: historialEstado.estadoAnterior,
        estadoNuevo: historialEstado.estadoNuevo,
        observacion: historialEstado.observacion,
        creadoEn: historialEstado.creadoEn,
        quien: { nombre: usuario.nombre, rol: usuario.rol },
      })
      .from(historialEstado)
      .innerJoin(usuario, eq(historialEstado.usuarioId, usuario.id))
      .where(eq(historialEstado.reclamoId, id))
      .orderBy(asc(historialEstado.creadoEn), asc(historialEstado.id)),
  ]);
  if (!fila) return undefined;
  return { ...fila, adhesiones, fotos: fotos.map((foto) => foto.url), historial };
}

/**
 * El estado de un reclamo que se quiere cambiar (G7), con el mismo límite de área que
 * `obtenerReclamoParaGestionar`: con un `areaId`, solo si es de una categoría de esa área. Los
 * anulados no se gestionan, así que no se encuentran.
 */
export async function obtenerEstadoParaCambiar(id: number, areaId: number | undefined): Promise<EstadoReclamo | undefined> {
  const [fila] = await db
    .select({ estado: reclamo.estado })
    .from(reclamo)
    .innerJoin(categoria, eq(reclamo.categoriaId, categoria.id))
    .where(
      and(
        eq(reclamo.id, id),
        ne(reclamo.estado, "anulado"),
        areaId === undefined ? undefined : eq(categoria.areaId, areaId),
      ),
    );
  return fila?.estado;
}

/** Nombre de un área, para mostrarle al operador de qué área es su bandeja. */
export async function obtenerNombreDelArea(areaId: number): Promise<string | undefined> {
  const [fila] = await db.select({ nombre: area.nombre }).from(area).where(eq(area.id, areaId));
  return fila?.nombre;
}

/**
 * Las categorías del filtro de la bandeja (G4), por nombre: las del área o, sin área (el
 * administrador), las de todas. Incluye las dadas de baja, porque sus reclamos siguen en la bandeja.
 */
export async function obtenerCategoriasDeLaBandeja(areaId: number | undefined): Promise<{ id: number; nombre: string }[]> {
  return db
    .select({ id: categoria.id, nombre: categoria.nombre })
    .from(categoria)
    .where(areaId === undefined ? undefined : eq(categoria.areaId, areaId))
    .orderBy(asc(categoria.nombre), asc(categoria.id));
}

/** Una fila de la tabla de categorías de la pantalla 10, Administración (G8). */
export type CategoriaParaAdministrar = {
  id: number;
  nombre: string;
  areaId: number;
  /** El área que la atiende. */
  area: string;
  /** Si el área que la atiende está activa: con el área dada de baja, la categoría no se puede dar de alta (G9). */
  areaActiva: boolean;
  activa: boolean;
};

const columnasDeCategoria = {
  id: categoria.id,
  nombre: categoria.nombre,
  areaId: categoria.areaId,
  area: area.nombre,
  areaActiva: area.activa,
  activa: categoria.activa,
};

/**
 * Todas las categorías, activas o dadas de baja, con el área que las atiende, en el orden en que
 * se crearon (el mismo del paso 1 del nuevo reclamo). Las dadas de baja siguen en la tabla para
 * poder darlas de alta otra vez.
 */
export async function obtenerCategoriasParaAdministrar(): Promise<CategoriaParaAdministrar[]> {
  return db
    .select(columnasDeCategoria)
    .from(categoria)
    .innerJoin(area, eq(area.id, categoria.areaId))
    .orderBy(asc(categoria.id));
}

/** Una categoría, para el formulario de edición. `undefined` si no existe. */
export async function obtenerCategoria(id: number): Promise<CategoriaParaAdministrar | undefined> {
  const [encontrada] = await db
    .select(columnasDeCategoria)
    .from(categoria)
    .innerJoin(area, eq(area.id, categoria.areaId))
    .where(eq(categoria.id, id));
  return encontrada;
}

/** Un área que se puede elegir para atender una categoría. */
export type AreaParaElegir = { id: number; nombre: string };

/**
 * Áreas que se ofrecen en el formulario de una categoría: las activas, por nombre. Al editar,
 * también la que ya atiende la categoría aunque esté dada de baja (G9), para no cambiarla sin querer.
 */
export async function obtenerAreasParaElegir(areaActualId?: number): Promise<AreaParaElegir[]> {
  return db
    .select({ id: area.id, nombre: area.nombre })
    .from(area)
    .where(areaActualId === undefined ? eq(area.activa, true) : or(eq(area.activa, true), eq(area.id, areaActualId)))
    .orderBy(asc(area.nombre));
}

/** Una fila de la sección Áreas de la pantalla 10 (G9). */
export type AreaParaAdministrar = {
  id: number;
  nombre: string;
  activa: boolean;
  /** Las categorías activas que atiende, en el orden en que se crearon. Mientras tenga alguna, no se puede dar de baja. */
  categorias: string[];
};

/**
 * Todas las áreas, activas o dadas de baja, por nombre, con las categorías activas que atiende
 * cada una. Las dadas de baja siguen en la tabla para poder darlas de alta otra vez.
 */
export async function obtenerAreasParaAdministrar(): Promise<AreaParaAdministrar[]> {
  const [areas, categorias] = await Promise.all([
    db.select({ id: area.id, nombre: area.nombre, activa: area.activa }).from(area).orderBy(asc(area.nombre), asc(area.id)),
    db
      .select({ nombre: categoria.nombre, areaId: categoria.areaId })
      .from(categoria)
      .where(eq(categoria.activa, true))
      .orderBy(asc(categoria.id)),
  ]);
  return areas.map((fila) => ({
    ...fila,
    categorias: categorias.filter((c) => c.areaId === fila.id).map((c) => c.nombre),
  }));
}

/** Un área, para el formulario de edición. `undefined` si no existe. */
export async function obtenerArea(id: number): Promise<{ id: number; nombre: string } | undefined> {
  const [encontrada] = await db.select({ id: area.id, nombre: area.nombre }).from(area).where(eq(area.id, id));
  return encontrada;
}

/** Una fila de la sección Operadores de la pantalla 10 (G10). */
export type OperadorParaAdministrar = {
  id: string;
  nombre: string;
  correo: string;
  areaId: number;
  /** El área que atiende. Puede estar dada de baja: sus operadores la siguen usando (G9). */
  area: string;
};

const columnasDeOperador = {
  id: usuario.id,
  nombre: usuario.nombre,
  correo: usuario.email,
  areaId: area.id,
  area: area.nombre,
};

/** Los operadores, por nombre, con el área que atiende cada uno. Los vecinos y administradores no aparecen. */
export async function obtenerOperadoresParaAdministrar(): Promise<OperadorParaAdministrar[]> {
  return db
    .select(columnasDeOperador)
    .from(usuario)
    // Todo operador tiene un área (restricción de la base), así que el `inner join` no deja a ninguno afuera.
    .innerJoin(area, eq(area.id, usuario.areaId))
    .where(eq(usuario.rol, "operador"))
    .orderBy(asc(usuario.nombre), asc(usuario.id));
}

/** Un operador, para el formulario de edición. `undefined` si no existe o no es operador. */
export async function obtenerOperador(id: string): Promise<OperadorParaAdministrar | undefined> {
  const [encontrado] = await db
    .select(columnasDeOperador)
    .from(usuario)
    .innerJoin(area, eq(area.id, usuario.areaId))
    .where(and(eq(usuario.id, id), eq(usuario.rol, "operador")));
  return encontrado;
}
