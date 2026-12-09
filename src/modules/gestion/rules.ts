// Reglas de negocio del módulo `gestion`: funciones puras, sin base de datos ni pantalla.
import { ESTADOS_RECLAMO, type EstadoReclamo } from "@/shared/db/schema";

/**
 * Cambios de estado que puede hacer un operador desde la gestión del reclamo (pantalla 9).
 * - Recibido puede pasar a En proceso, o directamente a Resuelto (un arreglo rápido) o a Rechazado.
 * - En proceso puede pasar a Resuelto o a Rechazado (por ejemplo, si al inspeccionarlo no corresponde).
 * - Resuelto, Rechazado y Anulado son finales: no se reabren. Si el problema vuelve, se hace otro reclamo.
 *
 * Anular no está acá: lo hace el vecino, solo en Recibido, con `puedeAnular` (R2).
 */
const TRANSICIONES: Record<EstadoReclamo, readonly EstadoReclamo[]> = {
  recibido: ["en_proceso", "resuelto", "rechazado"],
  en_proceso: ["resuelto", "rechazado"],
  resuelto: [],
  rechazado: [],
  anulado: [],
};

/**
 * Indica si un operador puede pasar un reclamo de `desde` a `hacia`. Dejar el mismo estado
 * no es un cambio, así que da `false`. La acción que cambia el estado (G7) la usa para
 * rechazar un cambio no permitido; que el operador sea del área del reclamo lo controla esa acción.
 */
export function puedeCambiarEstado(desde: EstadoReclamo, hacia: EstadoReclamo): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/**
 * Estados a los que un operador puede pasar un reclamo que está en `desde`, en el orden de
 * `ESTADOS_RECLAMO`. Son las opciones de la pantalla 9; si está vacía, el estado es final.
 */
export function estadosSiguientes(desde: EstadoReclamo): EstadoReclamo[] {
  return ESTADOS_RECLAMO.filter((hacia) => puedeCambiarEstado(desde, hacia));
}
