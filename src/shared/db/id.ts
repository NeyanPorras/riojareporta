// Tope de los ids de las tablas con una columna `integer` como clave: reclamo, categoría y área.
// Está aparte de `index.ts`, que abre la conexión con la base, para que lo puedan importar las
// reglas y los esquemas de cualquier módulo, también los que llegan al navegador.

/** El número más grande que entra en una columna `integer` de PostgreSQL. */
export const MAYOR_ID = 2_147_483_647;

/**
 * Si `id` puede ser el id de una fila: un entero de 1 a `MAYOR_ID`. Los ids que llegan a una acción
 * del servidor vienen del navegador, así que pueden traer cualquier cosa aunque TypeScript diga
 * `number`. Un número más grande que `MAYOR_ID` hace que la base rechace la consulta con un error
 * (#192, #204): se descarta antes, como uno que no existe.
 */
export function esIdPosible(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= MAYOR_ID;
}
