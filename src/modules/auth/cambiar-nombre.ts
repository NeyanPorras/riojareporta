import { authClient } from "@/shared/auth/client";
import { esNombreVacio } from "@/shared/auth/nombre";

export type ResultadoCambioDeNombre = { ok: true } | { ok: false; mensaje: string };

export const MENSAJE_NOMBRE_VACIO = "Escribí tu nombre.";
const MENSAJE_ERROR = "No se pudo guardar el nombre. Revisá la conexión y probá de nuevo.";

/**
 * Cambia el nombre del usuario con sesión, sin los espacios de los costados (#241). Better Auth lo
 * guarda en la base, y solo el de quien hace el pedido.
 * Devuelve un mensaje para mostrar si no se pudo, por ejemplo sin conexión.
 */
export async function cambiarNombre(nombre: string): Promise<ResultadoCambioDeNombre> {
  if (esNombreVacio(nombre)) return { ok: false, mensaje: MENSAJE_NOMBRE_VACIO };
  try {
    const { error } = await authClient.updateUser({ name: nombre.trim() });
    return error ? { ok: false, mensaje: MENSAJE_ERROR } : { ok: true };
  } catch {
    // Sin conexión, el pedido falla antes de llegar al servidor.
    return { ok: false, mensaje: MENSAJE_ERROR };
  }
}
