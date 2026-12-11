"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { area, categoria, historialEstado, reclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { obtenerEstadoParaCambiar } from "./queries";
import {
  RUTA_CATEGORIAS,
  validarCambioDeEstado,
  validarCategoria,
  type ErroresDeCategoria,
  type ErroresDelCambio,
} from "./rules";

// Acciones del módulo `gestion`. Cada una comprueba el rol en el servidor, porque ocultar la
// pantalla no alcanza:
// - el cambio de estado de la pantalla 9 (G7), para operadores y administradores;
// - las de la sección Categorías de la pantalla 10, Administración (G8), solo para administradores.

/** Lo que el formulario "Cambiar estado" muestra después de enviarlo. */
export type EstadoDelCambio = {
  /** `true` si el cambio se guardó. */
  ok?: boolean;
  /** El resultado para el operador: el cambio hecho, o por qué no se pudo hacer. */
  mensaje?: string;
  errores?: ErroresDelCambio;
  /** Lo que se había elegido y escrito, para no borrarlo si no se guardó. */
  valores?: { estado: string; observacion: string };
};

const RECLAMO_NO_ENCONTRADO = "No encontramos ese reclamo.";
const CAMBIADO_POR_OTRO =
  "Mientras tanto, otra persona cambió el estado de este reclamo. Revisá el historial y, si hace falta, volvé a intentarlo.";

/**
 * Cambia el estado de un reclamo desde la pantalla 9 (G7) y lo anota en el historial, con quién lo
 * hizo, la observación y la fecha. El formulario la usa con `cambiarEstado.bind(null, id)`.
 * - Un operador solo cambia los reclamos de su área; un administrador, los de todas, como en la bandeja.
 * - El cambio tiene que estar permitido y, para Rechazado, llevar el motivo (`validarCambioDeEstado`).
 */
export async function cambiarEstado(
  reclamoId: number,
  _anterior: EstadoDelCambio,
  datos: FormData,
): Promise<EstadoDelCambio> {
  // Fuera de cualquier `try`: sin sesión, `requerirRol` lleva al ingreso lanzando un error.
  const usuario = await requerirRol("operador", "administrador");
  const valores = { estado: texto(datos.get("estado")), observacion: texto(datos.get("observacion")) };
  // Todo operador tiene un área: la base no admite uno sin área (ver docs/arquitectura.md).
  const areaId = usuario.rol === "operador" ? (usuario.areaId as number) : undefined;
  const desde =
    Number.isSafeInteger(reclamoId) && reclamoId > 0 ? await obtenerEstadoParaCambiar(reclamoId, areaId) : undefined;
  if (!desde) return { mensaje: RECLAMO_NO_ENCONTRADO, valores };

  const cambio = validarCambioDeEstado(desde, valores);
  if (!cambio.ok) return { errores: cambio.errores, valores };

  const guardado = await db.transaction(async (tx) => {
    // Solo cambia si sigue en el estado que se leyó arriba. Si otra persona lo cambió mientras
    // tanto, no se pisa su cambio: el reclamo queda como lo dejó ella y no se anota nada.
    const cambiados = await tx
      .update(reclamo)
      .set({ estado: cambio.hacia })
      .where(and(eq(reclamo.id, reclamoId), eq(reclamo.estado, desde)))
      .returning({ id: reclamo.id });
    if (cambiados.length === 0) return false;
    await tx.insert(historialEstado).values({
      reclamoId,
      usuarioId: usuario.id,
      estadoAnterior: desde,
      estadoNuevo: cambio.hacia,
      observacion: cambio.observacion,
    });
    return true;
  });
  // Vuelve a dibujar la pantalla, con el estado y el historial como quedaron.
  refresh();
  if (!guardado) return { mensaje: CAMBIADO_POR_OTRO, valores };
  return { ok: true, mensaje: `El reclamo pasó a ${NOMBRE_DEL_ESTADO[cambio.hacia]}.` };
}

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
