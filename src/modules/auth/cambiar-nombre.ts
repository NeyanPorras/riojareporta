import { authClient } from "@/shared/auth/client";
import { CODIGO_NOMBRE_RECHAZADO, problemaDelNombre } from "@/shared/auth/nombre";

export type ResultadoCambioDeNombre = { ok: true } | { ok: false; mensaje: string };

const MENSAJE_ERROR = "No se pudo guardar el nombre. Revisá la conexión y probá de nuevo.";

/**
 * Cambia el nombre del usuario con sesión (#241). Better Auth lo guarda en la base, y solo el de
 * quien hace el pedido; las reglas están en `shared/auth/nombre.ts` y el servidor las controla.
 * Devuelve un mensaje para mostrar si no se pudo, por ejemplo sin conexión.
 */
export async function cambiarNombre(nombre: string): Promise<ResultadoCambioDeNombre> {
  const problema = problemaDelNombre(nombre);
  if (problema) return { ok: false, mensaje: problema };
  try {
    const { error } = await authClient.updateUser({ name: nombre.trim() });
    if (!error) return { ok: true };
    // Por ejemplo, si ya lo cambió en otra pestaña: el servidor dice desde cuándo se puede.
    const loRechazo = error.code === CODIGO_NOMBRE_RECHAZADO && error.message;
    return { ok: false, mensaje: loRechazo || MENSAJE_ERROR };
  } catch {
    // Sin conexión, el pedido falla antes de llegar al servidor.
    return { ok: false, mensaje: MENSAJE_ERROR };
  }
}
