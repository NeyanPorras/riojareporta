// El error que lanza `requerirRol` cuando el usuario no tiene el rol que pide la acción.
//
// Está en su propio archivo, sin nada del servidor, para que también lo pueda importar un componente
// del navegador: la pantalla de error (`app/error.tsx`) lo reconoce para mostrar su mensaje.

/** Lo que ve el usuario cuando no tiene permiso para lo que intentó hacer. */
export const MENSAJE_ACCESO_DENEGADO = "No tenés permiso para hacer esto.";

/**
 * Marca que identifica a `AccesoDenegado` cuando llega al navegador. En producción, Next.js no le
 * pasa al navegador el mensaje de un error del servidor, para no mostrar detalles internos: lo
 * cambia por uno genérico. El `digest`, en cambio, lo conserva si el error ya trae uno.
 */
export const DIGEST_ACCESO_DENEGADO = "ACCESO_DENEGADO";

/** Se lanza cuando el usuario tiene sesión pero no tiene el rol que pide la acción. */
export class AccesoDenegado extends Error {
  readonly digest = DIGEST_ACCESO_DENEGADO;

  constructor() {
    super(MENSAJE_ACCESO_DENEGADO);
    this.name = "AccesoDenegado";
  }
}

/**
 * Si el error que recibió la pantalla de error es un `AccesoDenegado`. Lo reconoce por el `digest`,
 * no por el mensaje, que en producción no llega.
 */
export function esAccesoDenegado(error: unknown): boolean {
  return error instanceof Error && "digest" in error && error.digest === DIGEST_ACCESO_DENEGADO;
}
