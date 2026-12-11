// Agregar fotos al nuevo reclamo (R6): comprimir cada una en el navegador (R3), validarla
// con `validarFotos` (R1), pedirle al servidor una URL temporal (B11) y subirla directo al
// almacenamiento. Lo que necesita del navegador y del servidor llega como dependencias,
// así se puede probar sin ninguno de los dos.

import type { ResultadoUrlDeSubida } from "./actions";
import { MAX_FOTOS, validarFotos, type FotoAValidar } from "./rules";

/** Una foto ya subida: su enlace público, la vista previa local y lo que pide `validarFotos`. */
export type FotoSubida = FotoAValidar & { enlace: string; vistaPrevia: string };

export type DependenciasSubida = {
  comprimir: (archivo: File) => Promise<File>;
  pedirUrl: (tipo: string) => Promise<ResultadoUrlDeSubida>;
  /** Sube la foto a la URL firmada. Devuelve `false` si el almacenamiento no la aceptó. */
  subir: (url: string, foto: File) => Promise<boolean>;
  vistaPrevia: (foto: File) => string;
};

export type ResultadoAgregarFotos = { subidas: FotoSubida[]; error?: string };

/**
 * Comprime, valida y sube las fotos nuevas, una por una y en orden. Si una falla, se detiene,
 * devuelve las que ya se subieron y un mensaje para el vecino. Si con las nuevas se pasaría
 * de `MAX_FOTOS`, no sube ninguna.
 */
export async function agregarFotos(
  actuales: readonly FotoAValidar[],
  nuevas: readonly File[],
  dependencias: DependenciasSubida,
): Promise<ResultadoAgregarFotos> {
  // `validarFotos` revisa la cantidad antes que nada: así el mensaje es el mismo que en el servidor.
  if (actuales.length + nuevas.length > MAX_FOTOS) {
    const cantidad = validarFotos([...actuales, ...nuevas]);
    return { subidas: [], error: cantidad.ok ? undefined : cantidad.error };
  }

  const subidas: FotoSubida[] = [];
  for (const original of nuevas) {
    let foto: File;
    try {
      foto = await dependencias.comprimir(original);
    } catch (error) {
      return { subidas, error: error instanceof Error ? error.message : "No se pudo leer la foto." };
    }

    // Se valida la foto ya comprimida: una de celular de 8 MB queda por debajo de 500 KB.
    const validacion = validarFotos([...actuales, ...subidas, foto]);
    if (!validacion.ok) return { subidas, error: validacion.error };

    const pedido = await dependencias.pedirUrl(foto.type);
    if (!pedido.ok) return { subidas, error: pedido.mensaje };

    if (!(await dependencias.subir(pedido.url, foto))) {
      const numero = actuales.length + subidas.length + 1;
      return { subidas, error: `No se pudo subir la foto ${numero}. Revisá la conexión y probá de nuevo.` };
    }

    subidas.push({ enlace: pedido.enlace, vistaPrevia: dependencias.vistaPrevia(foto), type: foto.type, size: foto.size });
  }
  return { subidas };
}

/** Sube la foto con un PUT a la URL firmada, con el mismo tipo con el que se firmó. */
export async function subirAUrlFirmada(url: string, foto: File): Promise<boolean> {
  try {
    const respuesta = await fetch(url, { method: "PUT", headers: { "Content-Type": foto.type }, body: foto });
    return respuesta.ok;
  } catch {
    return false;
  }
}
