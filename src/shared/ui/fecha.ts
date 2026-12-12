// La fecha se muestra con la hora de La Rioja, aunque el servidor esté en otro huso horario.
const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Argentina/La_Rioja",
});

/**
 * Fecha de un reclamo, por ejemplo "12/03/2026". Está en `shared` para que se vea igual en toda la
 * app: la usan "Mis reclamos" (R9), la bandeja (G3) y la gestión del reclamo (G6).
 */
export function fechaDelReclamo(fecha: Date): string {
  return FORMATO_FECHA.format(fecha);
}
