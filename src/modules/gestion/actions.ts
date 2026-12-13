"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { esquemaIdDeReclamo } from "@/modules/mapa";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { esIdPosible } from "@/shared/db/id";
import { area, categoria, historialEstado, reclamo, usuario } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { obtenerEstadoParaCambiar } from "./queries";
import {
  RUTA_AREAS,
  RUTA_CATEGORIAS,
  RUTA_OPERADORES,
  validarAltaDeOperador,
  validarArea,
  validarAreaDeOperador,
  validarCambioDeEstado,
  validarCategoria,
  type ErroresDeArea,
  type ErroresDeCategoria,
  type ErroresDelCambio,
  type ErroresDeOperador,
} from "./rules";

// Acciones del módulo `gestion`. Cada una comprueba el rol en el servidor, porque ocultar la
// pantalla no alcanza:
// - el cambio de estado de la pantalla 9 (G7), para operadores y administradores;
// - las de las secciones Categorías (G8), Áreas (G9) y Operadores (G10) de la pantalla 10,
//   Administración, solo para administradores.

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
  // El número llega del navegador: uno que no entra en la columna del id haría fallar la consulta (#192).
  const desde = esquemaIdDeReclamo.safeParse(reclamoId).success
    ? await obtenerEstadoParaCambiar(reclamoId, areaId)
    : undefined;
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

/**
 * Vuelve a ofrecer una categoría que estaba dada de baja. No lo hace si su área está dada de baja
 * (G9): sus reclamos irían a un área que ya no atiende. Primero hay que pasarla a otra área.
 */
export async function darDeAltaCategoria(id: number): Promise<void> {
  await cambiarActiva(id, true);
}

async function cambiarActiva(id: number, activa: boolean) {
  // Fuera de cualquier `try`: sin sesión, `requerirRol` lleva al ingreso lanzando un error.
  await requerirRol("administrador");
  if (!esIdPosible(id)) return;
  if (!activa) {
    await db.update(categoria).set({ activa }).where(eq(categoria.id, id));
  } else {
    await db.transaction(async (tx) => {
      // Traba la categoría y después su área (ver `trabarArea`), y recién entonces mira si el área está activa.
      const [actual] = await tx
        .select({ areaId: categoria.areaId })
        .from(categoria)
        .where(eq(categoria.id, id))
        .for("update");
      if (!actual || !(await trabarArea(tx, actual.areaId))?.activa) return;
      await tx.update(categoria).set({ activa }).where(eq(categoria.id, id));
    });
  }
  // Vuelve a dibujar la tabla con el cambio.
  refresh();
}

/** Una transacción de Drizzle, la que recibe `db.transaction`. */
type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Traba la fila de un área hasta el final de la transacción y la devuelve, o `undefined` si no
 * existe. Las tres acciones que pueden dejar una categoría activa en un área dada de baja (dar de
 * baja un área, dar de alta una categoría y guardar una categoría) la traban antes de mirar nada:
 * así, si dos administradores hacen una de ellas a la vez sobre la misma área, la segunda espera a
 * que termine la primera y ve su cambio. Un `update` con la condición adentro no alcanza, porque
 * con el aislamiento por defecto de PostgreSQL (`read committed`) solo traba la fila que cambia.
 * Cuando hace falta trabar también una categoría, se traba primero la categoría y después el área,
 * siempre en ese orden, para que dos acciones no queden esperándose entre sí.
 */
async function trabarArea(tx: Transaccion, id: number) {
  const [fila] = await tx.select({ activa: area.activa }).from(area).where(eq(area.id, id)).for("update");
  return fila;
}

const NOMBRE_REPETIDO = "Ya hay una categoría con ese nombre.";

async function guardarCategoria(datos: FormData, id?: number): Promise<EstadoDelFormulario> {
  await requerirRol("administrador");
  const valores = { nombre: texto(datos.get("nombre")), areaId: texto(datos.get("areaId")) };
  const validada = validarCategoria(valores);
  if (!validada.ok) return { errores: validada.errores, valores };
  if (id !== undefined && !esIdPosible(id)) redirect(RUTA_CATEGORIAS);

  let resultado: ErroresDeCategoria | "no existe" | undefined;
  try {
    resultado = await db.transaction(async (tx): Promise<ErroresDeCategoria | "no existe" | undefined> => {
      let areaActualId: number | undefined;
      if (id !== undefined) {
        const [actual] = await tx
          .select({ areaId: categoria.areaId })
          .from(categoria)
          .where(eq(categoria.id, id))
          .for("update");
        // Otro administrador la pudo haber borrado; hoy no hay forma de borrar una, pero por las dudas.
        if (!actual) return "no existe";
        areaActualId = actual.areaId;
      }

      // El área tiene que existir y estar activa. Al editar, se puede dejar la que ya tenía aunque
      // la hayan dado de baja (G9): el formulario la sigue ofreciendo.
      const areaElegida = await trabarArea(tx, validada.areaId);
      if (!areaElegida || (!areaElegida.activa && validada.areaId !== areaActualId)) {
        return { areaId: "Esa área ya no está disponible. Elegí otra." };
      }

      // Dos categorías no pueden llamarse igual, aunque cambien las mayúsculas: el vecino no las distinguiría.
      const [repetida] = await tx
        .select({ id: categoria.id })
        .from(categoria)
        .where(
          and(
            sql`lower(${categoria.nombre}) = lower(${validada.nombre})`,
            id === undefined ? undefined : ne(categoria.id, id),
          ),
        )
        .limit(1);
      if (repetida) return { nombre: NOMBRE_REPETIDO };

      const fila = { nombre: validada.nombre, areaId: validada.areaId };
      if (id === undefined) await tx.insert(categoria).values(fila);
      else await tx.update(categoria).set(fila).where(eq(categoria.id, id));
      return undefined;
    });
  } catch (error) {
    // Si otro administrador guardó el mismo nombre recién, la restricción `unique` de la base lo frena.
    if (esNombreRepetido(error)) return { errores: { nombre: NOMBRE_REPETIDO }, valores };
    throw error;
  }
  if (resultado !== undefined && resultado !== "no existe") return { errores: resultado, valores };
  // Fuera del `try`: `redirect` corta lanzando un error.
  redirect(RUTA_CATEGORIAS);
}

/** Lo que el formulario de un área muestra después de enviarlo, si no se pudo guardar. */
export type EstadoDelFormularioDeArea = {
  errores?: ErroresDeArea;
  /** Lo que se había escrito, para no borrarlo. */
  valores?: { nombre: string };
};

/** Da de alta un área y vuelve a la tabla. Si el nombre no está bien, devuelve el error. */
export async function crearArea(
  _anterior: EstadoDelFormularioDeArea,
  datos: FormData,
): Promise<EstadoDelFormularioDeArea> {
  return guardarArea(datos);
}

/**
 * Cambia el nombre de un área y vuelve a la tabla. Sus categorías, operadores y reclamos no
 * cambian. El formulario la usa con `editarArea.bind(null, id)`.
 */
export async function editarArea(
  id: number,
  _anterior: EstadoDelFormularioDeArea,
  datos: FormData,
): Promise<EstadoDelFormularioDeArea> {
  return guardarArea(datos, id);
}

/**
 * Da de baja un área: deja de ofrecerse para atender una categoría. No se borra, porque sus
 * operadores y los reclamos de sus categorías la siguen usando. No lo hace si todavía atiende
 * categorías activas: sus reclamos nuevos irían a un área dada de baja. Primero hay que pasarlas
 * a otra área o darlas de baja.
 */
export async function darDeBajaArea(id: number): Promise<void> {
  await requerirRol("administrador");
  if (!esIdPosible(id)) return;
  await db.transaction(async (tx) => {
    // Traba el área antes de mirar sus categorías (ver `trabarArea`).
    if (!(await trabarArea(tx, id))) return;
    const [conCategoriasActivas] = await tx
      .select({ id: categoria.id })
      .from(categoria)
      .where(and(eq(categoria.areaId, id), eq(categoria.activa, true)))
      .limit(1);
    if (conCategoriasActivas) return;
    await tx.update(area).set({ activa: false }).where(eq(area.id, id));
  });
  refresh();
}

/** Vuelve a ofrecer un área que estaba dada de baja. */
export async function darDeAltaArea(id: number): Promise<void> {
  await requerirRol("administrador");
  if (!esIdPosible(id)) return;
  await db.update(area).set({ activa: true }).where(eq(area.id, id));
  refresh();
}

const NOMBRE_DE_AREA_REPETIDO = "Ya hay un área con ese nombre.";

async function guardarArea(datos: FormData, id?: number): Promise<EstadoDelFormularioDeArea> {
  await requerirRol("administrador");
  const valores = { nombre: texto(datos.get("nombre")) };
  const validada = validarArea(valores);
  if (!validada.ok) return { errores: validada.errores, valores };

  if (id !== undefined) {
    const [actual] = esIdPosible(id) ? await db.select({ id: area.id }).from(area).where(eq(area.id, id)) : [];
    // Hoy no hay forma de borrar un área, pero por las dudas.
    if (!actual) redirect(RUTA_AREAS);
  }

  // Dos áreas no pueden llamarse igual, aunque cambien las mayúsculas: el administrador no las distinguiría.
  const [repetida] = await db
    .select({ id: area.id })
    .from(area)
    .where(and(sql`lower(${area.nombre}) = lower(${validada.nombre})`, id === undefined ? undefined : ne(area.id, id)))
    .limit(1);
  if (repetida) return { errores: { nombre: NOMBRE_DE_AREA_REPETIDO }, valores };

  try {
    if (id === undefined) await db.insert(area).values({ nombre: validada.nombre });
    else await db.update(area).set({ nombre: validada.nombre }).where(eq(area.id, id));
  } catch (error) {
    // Si otro administrador guardó el mismo nombre recién, la restricción `unique` de la base lo frena.
    if (esNombreRepetido(error)) return { errores: { nombre: NOMBRE_DE_AREA_REPETIDO }, valores };
    throw error;
  }
  // Fuera del `try`: `redirect` corta lanzando un error.
  redirect(RUTA_AREAS);
}

/** Lo que el formulario de un operador muestra después de enviarlo, si no se pudo guardar. */
export type EstadoDelFormularioDeOperador = {
  errores?: ErroresDeOperador;
  /** Lo que se había escrito y elegido, para no borrarlo. Al editar, el correo no se envía. */
  valores?: { correo: string; areaId: string };
};

const AREA_NO_DISPONIBLE = "Esa área ya no está disponible. Elegí otra.";

/**
 * Hace operador de un área a un usuario ya registrado, que se busca por su correo, y vuelve a la
 * tabla (G10). Las cuentas las crea cada persona al entrar, con Google o con su correo: acá solo se
 * le cambia el rol. Solo se convierte a un vecino con el correo verificado, y a un área activa.
 */
export async function crearOperador(
  _anterior: EstadoDelFormularioDeOperador,
  datos: FormData,
): Promise<EstadoDelFormularioDeOperador> {
  // Fuera de cualquier `try`: sin sesión, `requerirRol` lleva al ingreso lanzando un error.
  await requerirRol("administrador");
  const valores = { correo: texto(datos.get("correo")), areaId: texto(datos.get("areaId")) };
  const validado = validarAltaDeOperador(valores);
  if (!validado.ok) return { errores: validado.errores, valores };

  const errores = await db.transaction(async (tx): Promise<ErroresDeOperador | undefined> => {
    // Traba el área (ver `trabarArea`) y después el usuario, para que dos altas a la vez no se pisen.
    if (!(await trabarArea(tx, validado.areaId))?.activa) return { areaId: AREA_NO_DISPONIBLE };
    const [encontrado] = await tx
      .select({ id: usuario.id, rol: usuario.rol, emailVerificado: usuario.emailVerificado })
      .from(usuario)
      .where(sql`lower(${usuario.email}) = ${validado.correo}`)
      .for("update");
    if (!encontrado) {
      return {
        correo:
          "No hay ningún usuario registrado con ese correo. Tiene que entrar una vez a RiojaReporta antes de hacerlo operador.",
      };
    }
    if (encontrado.rol === "operador") {
      return { correo: "Ese usuario ya es operador. Para cambiarle el área, usá Editar en la tabla." };
    }
    if (encontrado.rol === "administrador") {
      return { correo: "Ese usuario es administrador: no se puede hacer operador." };
    }
    // Hoy el correo de una cuenta con contraseña no se verifica (#115): cualquiera pudo registrar el
    // de otra persona. Solo se da el rol a una cuenta cuyo correo está verificado, como las de Google.
    if (!encontrado.emailVerificado) {
      return { correo: "Ese usuario no verificó su correo. Tiene que entrar con Google antes de hacerlo operador." };
    }
    await tx.update(usuario).set({ rol: "operador", areaId: validado.areaId }).where(eq(usuario.id, encontrado.id));
    return undefined;
  });
  if (errores) return { errores, valores };
  // Fuera del `try` de la transacción: `redirect` corta lanzando un error.
  redirect(RUTA_OPERADORES);
}

/**
 * Le cambia el área a un operador y vuelve a la tabla (G10). Desde ese momento su bandeja muestra
 * los reclamos de la nueva área. Puede quedarse en la que ya tenía aunque esté dada de baja (G9),
 * pero no pasar a otra dada de baja. El formulario la usa con `editarOperador.bind(null, id)`.
 */
export async function editarOperador(
  id: string,
  _anterior: EstadoDelFormularioDeOperador,
  datos: FormData,
): Promise<EstadoDelFormularioDeOperador> {
  await requerirRol("administrador");
  const valores = { correo: "", areaId: texto(datos.get("areaId")) };
  const validado = validarAreaDeOperador(valores);
  if (!validado.ok) return { errores: validado.errores, valores };

  const resultado = await db.transaction(async (tx): Promise<ErroresDeOperador | "no es operador" | undefined> => {
    // Traba el área y después el usuario, en el mismo orden que `crearOperador`, para que dos
    // acciones a la vez no queden esperándose entre sí.
    const areaElegida = await trabarArea(tx, validado.areaId);
    const [actual] = await tx
      .select({ areaId: usuario.areaId })
      .from(usuario)
      .where(and(eq(usuario.id, id), eq(usuario.rol, "operador")))
      .for("update");
    if (!actual) return "no es operador";
    if (!areaElegida || (!areaElegida.activa && validado.areaId !== actual.areaId)) {
      return { areaId: AREA_NO_DISPONIBLE };
    }
    await tx.update(usuario).set({ areaId: validado.areaId }).where(eq(usuario.id, id));
    return undefined;
  });
  if (resultado !== undefined && resultado !== "no es operador") return { errores: resultado, valores };
  redirect(RUTA_OPERADORES);
}

/**
 * Da de baja a un operador (G10): vuelve a ser vecino, sin área. Su cuenta sigue, y puede entrar
 * como cualquier vecino, pero ya no ve la bandeja. Lo que anotó en el historial de los reclamos
 * queda como estaba. Un usuario que no es operador no se toca.
 */
export async function darDeBajaOperador(id: string): Promise<void> {
  await requerirRol("administrador");
  await db
    .update(usuario)
    .set({ rol: "vecino", areaId: null })
    .where(and(eq(usuario.id, id), eq(usuario.rol, "operador")));
  // Vuelve a dibujar la tabla sin él.
  refresh();
}

function texto(valor: FormDataEntryValue | null): string {
  return typeof valor === "string" ? valor : "";
}

// Drizzle envuelve el error de PostgreSQL; 23505 es "valor repetido en una columna `unique`".
function esNombreRepetido(error: unknown): boolean {
  const causa = error instanceof Error ? error.cause : undefined;
  return typeof causa === "object" && causa !== null && "code" in causa && causa.code === "23505";
}
