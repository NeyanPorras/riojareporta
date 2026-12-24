import { fechaYHoraDelHistorial } from "@/shared/ui/fecha";

// Reglas para cambiar el nombre de la cuenta (#241). Las usan el servidor (`databaseHooks`) y el
// perfil: por eso están en su propio archivo, sin nada del servidor.

/** Más letras no entran bien en el historial de la bandeja ni en la lista de operadores. */
export const LARGO_MAXIMO_NOMBRE = 60;

/** El nombre se ve en el historial de los reclamos: si cambiara seguido, no se sabría quién hizo qué. */
export const DIAS_ENTRE_CAMBIOS_DE_NOMBRE = 30;

/** El código del error del servidor cuando rechaza un nombre: su mensaje se le puede mostrar al usuario. */
export const CODIGO_NOMBRE_RECHAZADO = "NOMBRE_RECHAZADO";

const UN_DIA = 24 * 60 * 60 * 1000;

/** El aviso si el nombre no se puede guardar, o `null` si está bien. */
export function problemaDelNombre(nombre: string): string | null {
  // Pide una letra o un número: hay caracteres invisibles que `trim()` no saca.
  if (!/[\p{L}\p{N}]/u.test(nombre)) return "Escribí tu nombre.";
  if (nombre.trim().length > LARGO_MAXIMO_NOMBRE) {
    return `El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE} letras.`;
  }
  return null;
}

/**
 * Desde cuándo se puede volver a cambiar el nombre, o `null` si ya se puede. El primer cambio es
 * libre: lo necesita quien recupera una cuenta que otra persona registró con su correo.
 */
export function esperaParaCambiarElNombre(ultimoCambio: Date | null | undefined, ahora = new Date()): Date | null {
  if (!ultimoCambio) return null;
  const desde = new Date(ultimoCambio.getTime() + DIAS_ENTRE_CAMBIOS_DE_NOMBRE * UN_DIA);
  return desde > ahora ? desde : null;
}

/** Lleva la hora porque el plazo se cumple a esa hora, no al empezar el día. */
export function avisoDeEspera(desde: Date): string {
  return `Podés volver a cambiar tu nombre desde el ${fechaYHoraDelHistorial(desde)}.`;
}
