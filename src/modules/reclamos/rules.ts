// Reglas de negocio del módulo `reclamos`: funciones puras, sin base de datos ni pantalla.

import type { EstadoReclamo } from "@/shared/db/schema";
import { fechaYHoraDelHistorial } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";

/** Cantidad mínima de fotos de un reclamo. */
export const MIN_FOTOS = 1;

/** Cantidad máxima de fotos de un reclamo. */
export const MAX_FOTOS = 3;

/** Tipos de imagen aceptados. Son los que cualquier navegador puede mostrar. */
export const TIPOS_FOTO_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"] as const;
export type TipoFoto = (typeof TIPOS_FOTO_PERMITIDOS)[number];

/**
 * Extensión con la que se guarda cada tipo de foto en el almacenamiento. Al agregar un tipo a
 * `TIPOS_FOTO_PERMITIDOS`, TypeScript obliga a darle una extensión acá.
 */
export const EXTENSION_POR_TIPO: Record<TipoFoto, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Ruta con la que se guarda una foto nueva: `reclamos/<uuid>.<extensión>`. El nombre lo arma el
 * servidor, así nadie puede reemplazar una foto ajena, y no lleva el id del usuario, porque el
 * enlace es público y no tiene que decir quién hizo el reclamo.
 */
export function rutaDeFotoNueva(uuid: string, tipo: TipoFoto): string {
  return `reclamos/${uuid}.${EXTENSION_POR_TIPO[tipo]}`;
}

const RUTA_DE_FOTO = new RegExp(
  `^reclamos/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(${Object.values(EXTENSION_POR_TIPO).join("|")})$`,
);

/**
 * Indica si una ruta tiene la forma de las que arma `rutaDeFotoNueva`. La acción que crea el
 * reclamo (R4) la usa para no aceptar archivos que no subió un vecino con su URL de subida.
 */
export function esRutaDeFotoDeReclamo(ruta: string): boolean {
  return RUTA_DE_FOTO.test(ruta);
}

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
 * Cuántas URLs de subida puede tener un vecino sin usar en un reclamo, entre las que pidió en las
 * últimas `HORAS_PARA_USAR_UNA_FOTO` horas (#140). Las fotos de un reclamo enviado dejan de contar,
 * así que no limita cuántos reclamos se hacen: frena a quien quiera llenar el almacenamiento con
 * fotos que no usa.
 */
export const FOTOS_POR_DIA = 50;

/**
 * Horas que tiene un vecino para usar en un reclamo una foto que subió (#140). Después, si no está
 * en ningún reclamo, se borra del almacenamiento, y deja de contar para `FOTOS_POR_DIA`.
 */
export const HORAS_PARA_USAR_UNA_FOTO = 24;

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

/** Estado con el que se crea todo reclamo: la Municipalidad todavía no empezó a trabajar en él. */
export const ESTADO_INICIAL: EstadoReclamo = "recibido";

/**
 * Precisión, en metros, desde la que una ubicación del GPS se toma como buena: la misma distancia con
 * la que se buscan reclamos cercanos (`RADIO_DE_CERCANIA`, módulo `mapa`). Una ubicación peor suele
 * venir del wifi o de las antenas, antes de que el teléfono tenga señal de GPS (#229).
 */
export const PRECISION_SUFICIENTE = 30;

/**
 * Qué decirle al vecino cuando el pin quedó donde dijo el GPS. Recibe la precisión de la ubicación en
 * metros (`GeolocationCoordinates.accuracy`): si es peor que `PRECISION_SUFICIENTE`, avisa que es
 * aproximada, para que revise el pin.
 */
export function mensajeUbicacionDelGps(precision: number): string {
  if (precision <= PRECISION_SUFICIENTE) return "Ubicación tomada por GPS. Mové el pin si hace falta.";
  const metros = Math.round(precision).toLocaleString("es-AR");
  return `Ubicación aproximada (a unos ${metros} m). Revisá el pin y movelo si hace falta.`;
}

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

/** Dirección de la pantalla 6, Detalle de mi reclamo (R10): se abre al tocar un reclamo de "Mis reclamos". */
export function direccionDeMiReclamo(id: number): string {
  return `/mis-reclamos/${id}`;
}

/** Un registro del historial de estados, como lo ve el vecino en el detalle de su reclamo (R10). */
export type EntradaDeMiHistorial = {
  estadoNuevo: EstadoReclamo;
  observacion: string | null;
  creadoEn: Date;
};

/**
 * Una línea del historial del detalle de mi reclamo, como en el wireframe: "Recibido · 12/03/2026
 * 10:41", y la observación del operador si la escribió: "Rechazado · 13/03/2026 09:12 · "No es
 * un espacio público"". No dice quién hizo el cambio: el vecino necesita saber qué pasó con su
 * reclamo, no el nombre del operador.
 */
export function lineaDeMiHistorial(entrada: EntradaDeMiHistorial): string {
  const partes = [NOMBRE_DEL_ESTADO[entrada.estadoNuevo], fechaYHoraDelHistorial(entrada.creadoEn)];
  const observacion = entrada.observacion?.trim();
  if (observacion) partes.push(`"${observacion}"`);
  return partes.join(" · ");
}
