// Reglas de negocio del módulo `reclamos`: funciones puras, sin base de datos ni pantalla.

import type { EstadoReclamo } from "@/shared/db/schema";

/** Cantidad mínima de fotos de un reclamo. */
export const MIN_FOTOS = 1;

/** Cantidad máxima de fotos de un reclamo. */
export const MAX_FOTOS = 3;

/** Tipos de imagen aceptados. Son los que cualquier navegador puede mostrar. */
export const TIPOS_FOTO_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"] as const;
export type TipoFoto = (typeof TIPOS_FOTO_PERMITIDOS)[number];

/**
 * Cómo se le nombra cada tipo al vecino en los mensajes. Al agregar un tipo a
 * `TIPOS_FOTO_PERMITIDOS`, TypeScript obliga a darle un nombre acá.
 */
const NOMBRE_TIPO_FOTO: Record<TipoFoto, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
};

/**
 * Tamaño máximo de cada foto, en bytes (5 MB). Las fotos se comprimen en el navegador
 * antes de subirlas (R3) y quedan muy por debajo; este límite frena las que no pasaron por ahí.
 */
export const TAMANO_MAXIMO_FOTO = 5 * 1024 * 1024;

/**
 * Lo que `validarFotos` necesita saber de cada foto. Un `File` del navegador ya tiene
 * esta forma, así que se le puede pasar directo la lista que eligió el vecino.
 */
export type FotoAValidar = { type: string; size: number };

export type ResultadoValidacionFotos = { ok: true } | { ok: false; error: string };

function esTipoPermitido(tipo: string): boolean {
  return (TIPOS_FOTO_PERMITIDOS as readonly string[]).includes(tipo);
}

/** Une una lista para leerla en castellano: ["A", "B", "C"] → "A, B o C". */
function listaConO(elementos: readonly string[]): string {
  if (elementos.length <= 1) return elementos.join("");
  return `${elementos.slice(0, -1).join(", ")} o ${elementos.at(-1)}`;
}

/** Tipos permitidos como se los nombra en los mensajes, por ejemplo "JPG, PNG o WebP". */
const TIPOS_LEGIBLES = listaConO(TIPOS_FOTO_PERMITIDOS.map((tipo) => NOMBRE_TIPO_FOTO[tipo]));

/** Tamaño máximo en MB, con coma decimal si hace falta, por ejemplo "5" o "2,5". */
const MB_MAXIMOS = (TAMANO_MAXIMO_FOTO / (1024 * 1024)).toLocaleString("es-AR", { maximumFractionDigits: 1 });

/**
 * Única comprobación de las fotos de un reclamo: cantidad (de 1 a 3), tipo y tamaño.
 * Devuelve el primer problema encontrado, con un mensaje para mostrarle al vecino.
 * Mejora futura (ver docs/arquitectura.md): moderar el contenido de las imágenes desde acá.
 */
export function validarFotos(fotos: readonly FotoAValidar[]): ResultadoValidacionFotos {
  if (fotos.length < MIN_FOTOS) {
    return { ok: false, error: "Agregá al menos una foto del problema." };
  }
  if (fotos.length > MAX_FOTOS) {
    return { ok: false, error: `Podés subir como máximo ${MAX_FOTOS} fotos.` };
  }

  for (const [i, foto] of fotos.entries()) {
    if (!esTipoPermitido(foto.type)) {
      return { ok: false, error: `La foto ${i + 1} no es una imagen ${TIPOS_LEGIBLES}.` };
    }
    if (foto.size <= 0) {
      return { ok: false, error: `La foto ${i + 1} está vacía.` };
    }
    if (foto.size > TAMANO_MAXIMO_FOTO) {
      return { ok: false, error: `La foto ${i + 1} supera los ${MB_MAXIMOS} MB.` };
    }
  }

  return { ok: true };
}

/** Ubicación de un reclamo, como la elige el vecino en el paso 3 del nuevo reclamo (R7). */
export type UbicacionDelReclamo = { latitud: number; longitud: number };

/** Códigos de error de la geolocalización del navegador (`GeolocationPositionError.code`). */
const PERMISO_DENEGADO = 1;

/**
 * Qué decirle al vecino si no se pudo tomar su ubicación por GPS. Recibe el código del error del
 * navegador; sin código, el navegador no tiene geolocalización. En todos los casos puede marcarla a mano.
 */
export function mensajeSinUbicacion(codigo?: number): string {
  if (codigo === PERMISO_DENEGADO) {
    return "No tenemos permiso para usar tu ubicación. Tocá el mapa donde está el problema.";
  }
  return "No se pudo obtener tu ubicación. Tocá el mapa donde está el problema.";
}

/** Único estado en el que el vecino puede anular su reclamo. */
export const ESTADO_ANULABLE: EstadoReclamo = "recibido";

/**
 * Indica si un reclamo se puede anular según su estado: solo mientras está en Recibido,
 * es decir, antes de que la Municipalidad empiece a trabajar en él.
 * Que el reclamo sea del vecino lo controla la acción de anular (R11), no esta regla.
 */
export function puedeAnular(estado: EstadoReclamo): boolean {
  return estado === ESTADO_ANULABLE;
}
