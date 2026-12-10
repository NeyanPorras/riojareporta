import { authClient } from "@/shared/auth/client";

export type ResultadoCierreDeSesion = { ok: true } | { ok: false; mensaje: string };

const MENSAJE_ERROR = "No se pudo cerrar la sesión. Revisá la conexión y probá de nuevo.";

/**
 * Cierra la sesión desde el navegador: Better Auth la borra de la base y quita la cookie.
 * Devuelve un mensaje para mostrar si no se pudo, por ejemplo sin conexión.
 * La usa el botón "Cerrar sesión" de la pantalla de perfil (A7).
 */
export async function cerrarSesion(): Promise<ResultadoCierreDeSesion> {
  try {
    const { error } = await authClient.signOut();
    return error ? { ok: false, mensaje: MENSAJE_ERROR } : { ok: true };
  } catch {
    // Sin conexión, el pedido falla antes de llegar al servidor.
    return { ok: false, mensaje: MENSAJE_ERROR };
  }
}
