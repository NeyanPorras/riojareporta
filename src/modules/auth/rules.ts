// Reglas del módulo `auth`: funciones puras, sin base de datos ni pantalla.

const MENSAJES_DE_GOOGLE: Record<string, string> = {
  // El correo ya está registrado con contraseña y sin verificar: Better Auth no une las cuentas (ver A3).
  account_not_linked: "Ese correo ya tiene una cuenta con contraseña. Entrá con tu correo electrónico.",
  // La persona tocó "Cancelar" en la pantalla de Google.
  access_denied: "Cancelaste el ingreso con Google. Podés intentar de nuevo.",
};
const MENSAJE_GENERAL_DE_GOOGLE = "No se pudo entrar con Google. Probá de nuevo.";

/**
 * Mensaje para la pantalla de ingreso cuando Google devuelve al usuario con `?error=...`.
 * Recibe el valor tal como llega en la dirección; sin error, devuelve `null`.
 */
export function mensajeDeErrorDeIngreso(error: string | string[] | undefined): string | null {
  const codigo = Array.isArray(error) ? error[0] : error;
  if (!codigo) return null;
  return MENSAJES_DE_GOOGLE[codigo] ?? MENSAJE_GENERAL_DE_GOOGLE;
}
