import { type Almacenamiento, crearAlmacenamiento, leerConfiguracion } from "./almacenamiento";

// Almacenamiento de fotos. Se usa solo desde el servidor: las claves nunca llegan al navegador.
export { MINUTOS_PARA_SUBIR, type Almacenamiento, type FotoGuardada, type UrlDeSubida } from "./almacenamiento";

let almacenamiento: Almacenamiento | undefined;

/** Devuelve el almacenamiento configurado con las variables `STORAGE_*`. Se crea la primera vez que se usa. */
export function obtenerAlmacenamiento(): Almacenamiento {
  almacenamiento ??= crearAlmacenamiento(leerConfiguracion(process.env));
  return almacenamiento;
}
