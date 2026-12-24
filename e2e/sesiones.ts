import type { TestInfo } from "@playwright/test";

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

/** Correo de una vecina que se registró y no verificó su correo (#115): no puede tener sesión. */
export const CORREO_SIN_VERIFICAR = "e2e-sin-verificar@ejemplo.com";

/**
 * Otra sesión del operador de prueba, una por proyecto, que solo usa el test de cerrar sesión desde la
 * bandeja (`perfil.spec.ts`, #227). Es el mismo operador, pero no la sesión que comparten los demás
 * tests: cerrar sesión borra solo esta. Como `archivoSesionParaCerrar`, ese test no se puede repetir
 * ni reintentar.
 */
export const archivoSesionOperadorParaCerrar = (proyecto: string) => `playwright/.auth/cierre-operador-${proyecto}.json`;

/**
 * Cuántas vecinas prepara `sesion.setup.ts` para los tests que suben fotos. La app le permite a cada
 * vecino 50 fotos por día (#182): si todos esos tests usaran la misma vecina, una suite larga o
 * repetida llegaría al límite y la foto del paso 2 no aparecería (#188).
 */
export const VECINAS_QUE_SUBEN_FOTOS = 12;

/** Archivo de la sesión de la vecina número `n` (de 0 a `VECINAS_QUE_SUBEN_FOTOS - 1`) que sube fotos. */
export const archivoSesionQueSubeFotos = (n: number) => `playwright/.auth/fotos-${n}.json`;

/**
 * La sesión que usa un test que sube fotos. Cada test, en cada repetición y en cada reintento, toma
 * una de las vecinas que suben fotos, siempre la misma para ese test: así las subidas se reparten y
 * ninguna vecina llega al límite, corra con los procesos que corra. Se usa con
 * `test.use({ storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)) })`.
 */
export function sesionParaSubirFotos(testInfo: TestInfo): string {
  const clave = `${testInfo.testId}:${testInfo.repeatEachIndex}:${testInfo.retry}`;
  let hash = 0;
  for (const letra of clave) hash = (hash * 31 + letra.charCodeAt(0)) >>> 0;
  return archivoSesionQueSubeFotos(hash % VECINAS_QUE_SUBEN_FOTOS);
}
