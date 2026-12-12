import type { EstadoReclamo } from "@/shared/db/schema";

/**
 * Cómo se muestra cada estado de un reclamo, al vecino y al municipio. Está en `shared` porque lo
 * usan el mapa (M3), "Mis reclamos" (R9), el detalle de mi reclamo (R10), la bandeja (G3) y la gestión
 * del reclamo (G6).
 */
export const NOMBRE_DEL_ESTADO: Record<EstadoReclamo, string> = {
  recibido: "Recibido",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  rechazado: "Rechazado",
  anulado: "Anulado",
};
