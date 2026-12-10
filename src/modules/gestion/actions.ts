"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { area, categoria } from "@/shared/db/schema";
import { RUTA_CATEGORIAS, validarCategoria, type ErroresDeCategoria } from "./rules";

// Acciones de la sección Categorías de la pantalla 10, Administración (G8). Solo las puede usar
// un administrador: cada una lo comprueba en el servidor, porque ocultar la pantalla no alcanza.

/** Lo que el formulario de una categoría muestra después de enviarlo, si no se pudo guardar. */
export type EstadoDelFormulario = {
  errores?: ErroresDeCategoria;
  /** Lo que se había escrito, para no borrarlo. */
  valores?: { nombre: string; areaId: string };
};

/** Da de alta una categoría y vuelve a la tabla. Si algo no está bien, devuelve los errores. */
export async function crearCategoria(_anterior: EstadoDelFormulario, datos: FormData): Promise<EstadoDelFormulario> {
  return guardarCategoria(datos);
}

/**
 * Cambia el nombre o el área de una categoría y vuelve a la tabla. Los reclamos que ya tiene pasan
 * a la bandeja de la nueva área, porque la bandeja sigue a la categoría. El formulario la usa con
 * `editarCategoria.bind(null, id)`.
 */
export async function editarCategoria(
  id: number,
  _anterior: EstadoDelFormulario,
  datos: FormData,
): Promise<EstadoDelFormulario> {
  return guardarCategoria(datos, id);
}

/**
 * Da de baja una categoría: deja de ofrecerse en el nuevo reclamo y en el filtro del mapa. No se
 * borra, porque los reclamos que ya tiene la siguen usando y siguen en la bandeja.
 */
export async function darDeBajaCategoria(id: number): Promise<void> {
  await cambiarActiva(id, false);
}

/** Vuelve a ofrecer una categoría que estaba dada de baja. */
export async function darDeAltaCategoria(id: number): Promise<void> {
  await cambiarActiva(id, true);
}

async function cambiarActiva(id: number, activa: boolean) {
  // Fuera de cualquier `try`: sin sesión, `requerirRol` lleva al ingreso lanzando un error.
  await requerirRol("administrador");
  if (!Number.isSafeInteger(id)) return;
  await db.update(categoria).set({ activa }).where(eq(categoria.id, id));
  // Vuelve a dibujar la tabla con el cambio.
  refresh();
}

const NOMBRE_REPETIDO = "Ya hay una categoría con ese nombre.";

async function guardarCategoria(datos: FormData, id?: number): Promise<EstadoDelFormulario> {
  await requerirRol("administrador");
  const valores = { nombre: texto(datos.get("nombre")), areaId: texto(datos.get("areaId")) };
  const validada = validarCategoria(valores);
  if (!validada.ok) return { errores: validada.errores, valores };

  let areaActualId: number | undefined;
  if (id !== undefined) {
    const [actual] = Number.isSafeInteger(id)
      ? await db.select({ areaId: categoria.areaId }).from(categoria).where(eq(categoria.id, id))
      : [];
    // Otro administrador la pudo haber borrado; hoy no hay forma de borrar una, pero por las dudas.
    if (!actual) redirect(RUTA_CATEGORIAS);
    areaActualId = actual.areaId;
  }

  // El área tiene que existir y estar activa. Al editar, se puede dejar la que ya tenía aunque
  // la hayan dado de baja (G9): el formulario la sigue ofreciendo.
  const [areaElegida] = await db
    .select({ activa: area.activa })
    .from(area)
    .where(eq(area.id, validada.areaId));
  if (!areaElegida || (!areaElegida.activa && validada.areaId !== areaActualId)) {
    return { errores: { areaId: "Esa área ya no está disponible. Elegí otra." }, valores };
  }

  // Dos categorías no pueden llamarse igual, aunque cambien las mayúsculas: el vecino no las distinguiría.
  const [repetida] = await db
    .select({ id: categoria.id })
    .from(categoria)
    .where(
      and(
        sql`lower(${categoria.nombre}) = lower(${validada.nombre})`,
        id === undefined ? undefined : ne(categoria.id, id),
      ),
    )
    .limit(1);
  if (repetida) return { errores: { nombre: NOMBRE_REPETIDO }, valores };

  const fila = { nombre: validada.nombre, areaId: validada.areaId };
  try {
    if (id === undefined) await db.insert(categoria).values(fila);
    else await db.update(categoria).set(fila).where(eq(categoria.id, id));
  } catch (error) {
    // Si otro administrador guardó el mismo nombre recién, la restricción `unique` de la base lo frena.
    if (esNombreRepetido(error)) return { errores: { nombre: NOMBRE_REPETIDO }, valores };
    throw error;
  }
  // Fuera del `try`: `redirect` corta lanzando un error.
  redirect(RUTA_CATEGORIAS);
}

function texto(valor: FormDataEntryValue | null): string {
  return typeof valor === "string" ? valor : "";
}

// Drizzle envuelve el error de PostgreSQL; 23505 es "valor repetido en una columna `unique`".
function esNombreRepetido(error: unknown): boolean {
  const causa = error instanceof Error ? error.cause : undefined;
  return typeof causa === "object" && causa !== null && "code" in causa && causa.code === "23505";
}
