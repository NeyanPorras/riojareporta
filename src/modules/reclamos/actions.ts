"use server";

import { randomUUID } from "node:crypto";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { historialEstado, reclamo, reclamoFoto } from "@/shared/db/schema";
import { obtenerAlmacenamiento } from "@/shared/storage";
import { enlacesDeFotosYaUsados, esCategoriaActiva } from "./queries";
import {
  ESTADO_INICIAL,
  esRutaDeFotoDeReclamo,
  rutaDeFotoNueva,
  TIPOS_FOTO_PERMITIDOS,
  validarFotos,
  type FotoAValidar,
  type TipoFoto,
} from "./rules";
import { esquemaNuevoReclamo, type DatosNuevoReclamo } from "./schema";

function esTipoFoto(tipo: string): tipo is TipoFoto {
  return (TIPOS_FOTO_PERMITIDOS as readonly string[]).includes(tipo);
}

export type ResultadoUrlDeSubida = { ok: true; url: string; enlace: string } | { ok: false; mensaje: string };

/**
 * Entrega una URL temporal para que el navegador suba una foto directo al almacenamiento
 * (ver docs/arquitectura.md, "Fotos"). La foto se sube con un PUT a `url`, con el mismo
 * `Content-Type`, y después se ve en `enlace`, que es lo que recibe la acción que crea el reclamo.
 * Solo la puede pedir un vecino: sin sesión, `requerirRol` lo envía al ingreso.
 * El nombre del archivo lo arma el servidor con un UUID, así nadie puede reemplazar una foto ajena.
 * La ruta no lleva el id del usuario: el enlace es público y no tiene que decir quién hizo el reclamo.
 */
export async function pedirUrlDeSubidaDeFoto(tipo: string): Promise<ResultadoUrlDeSubida> {
  // Fuera del `try`: si no, el `catch` se tragaría la redirección al ingreso (docs/arquitectura.md, sección 5).
  await requerirRol("vecino");

  if (!esTipoFoto(tipo)) return { ok: false, mensaje: "La foto tiene que ser una imagen JPG, PNG o WebP." };

  const ruta = rutaDeFotoNueva(randomUUID(), tipo);
  try {
    const { url, enlace } = await obtenerAlmacenamiento().crearUrlDeSubida({ ruta, tipo });
    return { ok: true, url, enlace };
  } catch (error) {
    console.error("No se pudo firmar la subida de una foto", error);
    return { ok: false, mensaje: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos." };
  }
}

export type ResultadoCrearReclamo = { ok: true; id: number } | { ok: false; mensaje: string };

const DATOS_INVALIDOS = "Revisá los datos del reclamo y probá de nuevo.";
const ERROR_GENERAL = "No se pudo enviar el reclamo. Probá de nuevo en unos minutos.";

/**
 * Crea el reclamo de un vecino en estado Recibido, con sus fotos y el primer registro del historial
 * (R4). La llama el paso 5 del nuevo reclamo (R8). Sigue el flujo de docs/arquitectura.md:
 * 1. Solo un vecino: sin sesión, `requerirRol` lo envía al ingreso; otro rol recibe `AccesoDenegado`.
 * 2. Valida la forma de los datos con `esquemaNuevoReclamo`.
 * 3. Aplica las reglas: la categoría tiene que estar activa, y las fotos pasan por `validarFotos`
 *    con el tipo y el tamaño que registró el almacenamiento, no con lo que diga el navegador.
 * 4. Guarda el reclamo, sus fotos y el historial juntos, en una transacción: o se guarda todo o nada.
 * 5. Devuelve el id del reclamo, o un mensaje para mostrarle al vecino.
 */
export async function crearReclamo(datos: DatosNuevoReclamo): Promise<ResultadoCrearReclamo> {
  // Fuera del `try`: si no, el `catch` se tragaría la redirección al ingreso (docs/arquitectura.md, sección 5).
  const usuario = await requerirRol("vecino");

  // Los mensajes de `esquemaNuevoReclamo` son para el vecino; cualquier otro problema de forma
  // (por ejemplo, un dato de otro tipo) no lo puede causar la pantalla, así que va un mensaje general.
  const validacion = esquemaNuevoReclamo.safeParse(datos, { error: () => DATOS_INVALIDOS });
  if (!validacion.success) return { ok: false, mensaje: validacion.error.issues[0].message };
  const { categoriaId, fotos: enlaces, ubicacion, descripcion, direccion } = validacion.data;

  try {
    if (!(await esCategoriaActiva(categoriaId))) {
      return { ok: false, mensaje: "Esa categoría ya no está disponible. Elegí otra." };
    }

    const fotos = await revisarFotos(enlaces);
    if (!fotos.ok) return fotos;

    const id = await db.transaction(async (tx) => {
      const [nuevo] = await tx
        .insert(reclamo)
        .values({
          usuarioId: usuario.id,
          categoriaId,
          descripcion,
          direccion,
          ubicacion: { x: ubicacion.longitud, y: ubicacion.latitud },
          estado: ESTADO_INICIAL,
        })
        .returning({ id: reclamo.id });
      // En el orden en que el vecino eligió las fotos: la primera es la que se muestra primero.
      await tx.insert(reclamoFoto).values(enlaces.map((url) => ({ reclamoId: nuevo.id, url })));
      await tx.insert(historialEstado).values({
        reclamoId: nuevo.id,
        usuarioId: usuario.id,
        estadoAnterior: null,
        estadoNuevo: ESTADO_INICIAL,
      });
      return nuevo.id;
    });
    return { ok: true, id };
  } catch (error) {
    console.error("No se pudo crear un reclamo", error);
    return { ok: false, mensaje: ERROR_GENERAL };
  }
}

/**
 * Comprueba las fotos de un reclamo nuevo a partir de sus enlaces. Cada una tiene que ser una foto
 * que un vecino subió con `pedirUrlDeSubidaDeFoto`, estar en el almacenamiento, no repetirse y no
 * estar ya en otro reclamo. Su tipo y su tamaño se leen del almacenamiento y se controlan con
 * `validarFotos`, la única comprobación de fotos (docs/arquitectura.md, "Fotos"), igual que la cantidad.
 */
async function revisarFotos(enlaces: readonly string[]): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  if (new Set(enlaces).size !== enlaces.length) {
    return { ok: false, mensaje: "Elegiste la misma foto más de una vez." };
  }

  const almacenamiento = obtenerAlmacenamiento();
  const rutas: string[] = [];
  for (const [i, enlace] of enlaces.entries()) {
    const ruta = almacenamiento.rutaDeEnlace(enlace);
    if (!ruta || !esRutaDeFotoDeReclamo(ruta)) {
      return { ok: false, mensaje: `La foto ${i + 1} no es válida. Volvé a subirla.` };
    }
    rutas.push(ruta);
  }

  const guardadas = await Promise.all(rutas.map((ruta) => almacenamiento.leerFoto(ruta)));
  const faltante = guardadas.indexOf(null);
  if (faltante !== -1) {
    return { ok: false, mensaje: `La foto ${faltante + 1} no terminó de subirse. Volvé a subirla.` };
  }
  const validacion = validarFotos(guardadas as FotoAValidar[]);
  if (!validacion.ok) return { ok: false, mensaje: validacion.error };

  const usados = new Set(await enlacesDeFotosYaUsados(enlaces));
  const repetida = enlaces.findIndex((enlace) => usados.has(enlace));
  if (repetida !== -1) {
    return { ok: false, mensaje: `La foto ${repetida + 1} ya está en otro reclamo. Elegí otra.` };
  }

  return { ok: true };
}
