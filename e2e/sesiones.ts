// Sesiones que prepara `sesion.setup.ts` antes de los tests de punta a punta.
// Los tests que necesitan una la usan con `test.use({ storageState: ARCHIVO_SESION_VECINO })`.
export const ARCHIVO_SESION_VECINO = "playwright/.auth/vecino.json";
export const ARCHIVO_SESION_OPERADOR = "playwright/.auth/operador.json";
export const ARCHIVO_SESION_ADMINISTRADOR = "playwright/.auth/administrador.json";
