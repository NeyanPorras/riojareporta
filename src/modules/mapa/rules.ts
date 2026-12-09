// Reglas de negocio del módulo `mapa`: funciones puras, sin base de datos ni pantalla.

import type { EstadoReclamo } from "@/shared/db/schema";
import type { MarcadorDelMapa } from "@/shared/ui/mapa";
import type { ReclamoDelMapa } from "./queries";

/** Cómo se muestra cada estado al vecino. */
export const NOMBRE_DEL_ESTADO: Record<EstadoReclamo, string> = {
  recibido: "Recibido",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  rechazado: "Rechazado",
  anulado: "Anulado",
};

/** Dirección de la pantalla 3, Detalle de reclamo (M5). */
export function direccionDelDetalle(id: number): string {
  return `/reclamos/${id}`;
}

/**
 * El pin de un reclamo en el mapa: su ubicación, la etiqueta que lee un lector de pantalla
 * (por ejemplo, "Reclamo 12: Bache, En proceso") y el detalle que abre al tocarlo.
 */
export function marcadorDeReclamo(reclamo: ReclamoDelMapa): MarcadorDelMapa {
  return {
    id: reclamo.id,
    posicion: [reclamo.ubicacion.x, reclamo.ubicacion.y],
    etiqueta: `Reclamo ${reclamo.id}: ${reclamo.categoria}, ${NOMBRE_DEL_ESTADO[reclamo.estado]}`,
    href: direccionDelDetalle(reclamo.id),
  };
}
