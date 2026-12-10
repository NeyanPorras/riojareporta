// Validación de los datos que llegan a las acciones del módulo `mapa` (docs/arquitectura.md, decisión 3).
// Comprueba la forma de los datos; las reglas de negocio (por ejemplo, quién puede adherir) están en `rules.ts`.
import { z } from "zod";
import { MAYOR_ID } from "./rules";

/** Mensaje para el vecino cuando el número de reclamo no corresponde a ninguno. */
export const RECLAMO_INEXISTENTE = "Ese reclamo no existe.";

/**
 * El número de reclamo que manda el botón "Yo también" (M7). Llega desde el navegador, así que puede
 * traer cualquier cosa aunque TypeScript diga `number`: tiene que ser un entero positivo, y no más
 * grande que el que entra en la columna del id. Si no, la base rechaza la consulta con un error.
 */
export const esquemaIdDeReclamo = z
  .number({ error: RECLAMO_INEXISTENTE })
  .int({ error: RECLAMO_INEXISTENTE })
  .positive({ error: RECLAMO_INEXISTENTE })
  .max(MAYOR_ID, { error: RECLAMO_INEXISTENTE });
