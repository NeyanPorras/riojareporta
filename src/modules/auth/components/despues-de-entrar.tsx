import { redirigirSegunRol } from "../redirigir-segun-rol";

/**
 * Paso intermedio después de entrar, con Google o con el correo (A6): no muestra nada, solo lleva
 * al usuario a la pantalla principal de su rol, o a la del reclamo del que vino (`volver`, #157).
 * La sesión se lee en cada pedido, así que la página la pone dentro de un `<Suspense>` (cacheComponents).
 */
export async function DespuesDeEntrar({ volver }: { volver: Promise<string | string[] | undefined> }): Promise<never> {
  return redirigirSegunRol(await volver);
}
