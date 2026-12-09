import { authClient } from "@/shared/auth/client";
import { LARGO_MINIMO_CONTRASENA } from "@/shared/auth/contrasena";

// Mensajes para el usuario según el código de error de Better Auth.
const MENSAJES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no son correctos.",
  INVALID_EMAIL: "El correo no es válido.",
  // Datos con un formato que no corresponde, por ejemplo un correo mal escrito.
  VALIDATION_ERROR: "Revisá que el correo esté bien escrito y que no falte ningún dato.",
  USER_ALREADY_EXISTS: "Ya hay una cuenta con ese correo. Probá entrar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya hay una cuenta con ese correo. Probá entrar.",
  PASSWORD_TOO_SHORT: `La contraseña tiene que tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`,
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
};
const MENSAJE_GENERAL = "No se pudo entrar. Probá de nuevo en unos minutos.";

export type ResultadoIngreso = { ok: true } | { ok: false; mensaje: string };

function resultado(error: { code?: string; status?: number } | null): ResultadoIngreso {
  if (!error) return { ok: true };
  // Better Auth limita los intentos de ingreso por dirección IP.
  if (error.status === 429) return { ok: false, mensaje: "Hubo demasiados intentos. Esperá un minuto y probá de nuevo." };
  return { ok: false, mensaje: MENSAJES[error.code ?? ""] ?? MENSAJE_GENERAL };
}

/**
 * Registra a un vecino con su nombre, correo y contraseña, y le abre la sesión.
 * Devuelve un mensaje para mostrar en el formulario si no se pudo.
 * La usa la pantalla de ingreso (A4).
 */
export async function registrarseConCorreo(datos: { nombre: string; email: string; contrasena: string }) {
  const { error } = await authClient.signUp.email({
    name: datos.nombre.trim(),
    email: datos.email.trim(),
    password: datos.contrasena,
  });
  return resultado(error);
}

/**
 * Abre la sesión de alguien que ya tiene cuenta con correo y contraseña.
 * Devuelve un mensaje para mostrar en el formulario si no se pudo.
 * La usa la pantalla de ingreso (A4).
 */
export async function entrarConCorreo(datos: { email: string; contrasena: string }) {
  const { error } = await authClient.signIn.email({ email: datos.email.trim(), password: datos.contrasena });
  return resultado(error);
}
