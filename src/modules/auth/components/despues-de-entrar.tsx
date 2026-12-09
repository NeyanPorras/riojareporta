import { redirigirSegunRol } from "../redirigir-segun-rol";

/**
 * Paso intermedio después de entrar, con Google o con el correo (A6): no muestra nada, solo lleva
 * al usuario a la pantalla principal de su rol. La sesión se lee en cada pedido, así que la página
 * la pone dentro de un `<Suspense>` (cacheComponents).
 */
export async function DespuesDeEntrar(): Promise<never> {
  return redirigirSegunRol();
}
