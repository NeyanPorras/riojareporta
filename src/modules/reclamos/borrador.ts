// El borrador del nuevo reclamo (pantalla 4): lo que el vecino va cargando en cada paso, en memoria,
// hasta que lo envía en el paso 5 (R8).
import type { DatosNuevoReclamo, UbicacionDelReclamo } from "./schema";
import type { FotoSubida } from "./subir-fotos";

/** Lo que el vecino lleva cargado. Cada paso agrega su dato. */
export type BorradorReclamo = {
  categoriaId?: number;
  fotos?: FotoSubida[];
  ubicacion?: UbicacionDelReclamo;
  descripcion?: string;
  direccion?: string;
};

/**
 * Los datos que recibe `crearReclamo`, a partir del borrador: de cada foto va solo su enlace, porque
 * ya se subió en el paso 2. Los textos van como los escribió el vecino; los espacios de los costados
 * los saca el servidor. Sin categoría o sin ubicación devuelve `undefined`: no se llega al paso 5
 * sin ellas, pero el tipo no lo puede asegurar.
 */
export function datosParaEnviar(borrador: BorradorReclamo): DatosNuevoReclamo | undefined {
  const { categoriaId, fotos = [], ubicacion, descripcion, direccion } = borrador;
  if (categoriaId === undefined || ubicacion === undefined) return undefined;
  return {
    categoriaId,
    fotos: fotos.map((foto) => foto.enlace),
    ubicacion,
    ...(descripcion !== undefined && { descripcion }),
    ...(direccion !== undefined && { direccion }),
  };
}
