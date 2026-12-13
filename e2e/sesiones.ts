// Sesiones que prepara `sesion.setup.ts` antes de los tests de punta a punta.
// Los tests que necesitan una la usan con `test.use({ storageState: ARCHIVO_SESION_VECINO })`.
export const ARCHIVO_SESION_VECINO = "playwright/.auth/vecino.json";
export const ARCHIVO_SESION_OPERADOR = "playwright/.auth/operador.json";
export const ARCHIVO_SESION_ADMINISTRADOR = "playwright/.auth/administrador.json";

/**
 * Sesión de una vecina que solo usa el test de cerrar sesión (`perfil.spec.ts`), una por proyecto
 * (`celular` o `escritorio`): cerrar sesión la borra, así que no puede ser la que comparten los demás.
 *
 * Por eso **ese test no se puede repetir ni reintentar** (#144). Después de la primera vez que toca
 * "Cerrar sesión", la sesión ya no existe: un reintento de GitHub Actions (`retries: 2`) o una
 * corrida con `--repeat-each` falla en "Vecina que cierra sesión", porque `/perfil` lleva al
 * ingreso. Si en el reporte ves que el reintento falló ahí, el error que importa es el del
 * **primer intento**: buscalo arriba en el reporte.
 */
export const archivoSesionParaCerrar = (proyecto: string) => `playwright/.auth/cierre-${proyecto}.json`;
