// La fecha se muestra con la hora de La Rioja, aunque el servidor esté en otro huso horario.
const FORMATO_FECHA = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Argentina/La_Rioja",
});

/**
 * Fecha de un reclamo, por ejemplo "12/03/2026". Está en `shared` para que se vea igual en toda la
 * app: la usan "Mis reclamos" (R9), el detalle de mi reclamo (R10), la bandeja (G3) y la gestión
 * del reclamo (G6).
 */
export function fechaDelReclamo(fecha: Date): string {
  return FORMATO_FECHA.format(fecha);
}

const FORMATO_HORA = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/La_Rioja",
});

/**
 * Fecha y hora de un cambio del historial, en la hora de La Rioja: "12/03/2026 10:41". La usan el
 * historial del detalle de mi reclamo (R10) y el de la gestión del reclamo (G6).
 */
export function fechaYHoraDelHistorial(fecha: Date): string {
  return `${fechaDelReclamo(fecha)} ${FORMATO_HORA.format(fecha)}`;
}
