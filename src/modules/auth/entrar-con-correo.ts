import { authClient } from "@/shared/auth/client";
import { LARGO_MINIMO_CONTRASENA } from "@/shared/auth/contrasena";
import { direccionParaVerificar, RUTA_NUEVA_CONTRASENA } from "./rules";

// Mensajes para el usuario según el código de error de Better Auth.
const MENSAJES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no son correctos.",
  INVALID_EMAIL: "El correo no es válido.",
  // Datos con un formato que no corresponde, por ejemplo un correo mal escrito.
  VALIDATION_ERROR: "Revisá que el correo esté bien escrito y que no falte ningún dato.",
  EMAIL_NOT_VERIFIED: "Todavía no verificaste tu correo. Buscá el enlace que te mandamos o pedí otro.",
  PASSWORD_TOO_SHORT: `La contraseña tiene que tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`,
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
  // El enlace para cambiar la contraseña sirve una sola vez y vence en 1 hora.
  INVALID_TOKEN: "El enlace venció o ya se usó. Pedí otro.",
  TOKEN_EXPIRED: "El enlace venció o ya se usó. Pedí otro.",
};
const MENSAJE_GENERAL = "No se pudo entrar. Probá de nuevo en unos minutos.";
const MENSAJE_GENERAL_DE_CORREO = "No se pudo completar el pedido. Probá de nuevo en unos minutos.";

/** `faltaVerificar` indica que la contraseña es correcta, pero la cuenta todavía no confirmó su correo. */
export type ResultadoIngreso = { ok: true } | { ok: false; mensaje: string; faltaVerificar?: true };

type Respuesta = { error: { code?: string; status?: number } | null };

async function resultado(pedido: Promise<Respuesta>, mensajeGeneral = MENSAJE_GENERAL): Promise<ResultadoIngreso> {
  let error: Respuesta["error"];
  try {
    ({ error } = await pedido);
  } catch {
    // Sin conexión, el pedido falla antes de llegar al servidor.
    return { ok: false, mensaje: mensajeGeneral };
  }
  if (!error) return { ok: true };
  // Better Auth limita los intentos de ingreso y los pedidos de correos por dirección IP.
  if (error.status === 429) return { ok: false, mensaje: "Hubo demasiados intentos. Esperá un minuto y probá de nuevo." };
  const mensaje = MENSAJES[error.code ?? ""] ?? mensajeGeneral;
  return error.code === "EMAIL_NOT_VERIFIED" ? { ok: false, mensaje, faltaVerificar: true } : { ok: false, mensaje };
}

/**
 * Registra a un vecino con su nombre, correo y contraseña, y le manda el correo para verificar la
 * cuenta (#115). No abre la sesión: para entrar hay que tocar el enlace y escribir la contraseña. Si el correo ya tenía cuenta
 * también devuelve `ok`, para no revelar quién está registrado: el aviso le llega por correo.
 * `volver` es la pantalla de la que vino, si la hay: el enlace del correo la conserva (#157).
 */
export async function registrarseConCorreo(datos: {
  nombre: string;
  email: string;
  contrasena: string;
  volver?: string | null;
}) {
  return resultado(
    authClient.signUp.email({
      name: datos.nombre.trim(),
      email: datos.email.trim(),
      password: datos.contrasena,
      callbackURL: direccionParaVerificar(datos.volver),
    }),
  );
}

/**
 * Abre la sesión de alguien que ya tiene cuenta con correo y contraseña.
 * Devuelve un mensaje para mostrar en el formulario si no se pudo.
 * La usa la pantalla de ingreso (A4).
 *
 * `codigo` es el del enlace para verificar el correo, si vino por ahí (#115). Se usa solo después de
 * que Better Auth aceptó la contraseña: si la cuenta la creó otra persona, el dueño del correo no
 * sabe esa contraseña, y tocar el enlace no le sirve a la otra persona para entrar.
 */
export async function entrarConCorreo(datos: { email: string; contrasena: string; codigo?: string | null }) {
  const entrar = () => resultado(authClient.signIn.email({ email: datos.email.trim(), password: datos.contrasena }));
  const ingreso = await entrar();
  if (ingreso.ok || !ingreso.faltaVerificar || !datos.codigo) return ingreso;
  // Con el código de otra cuenta, la contraseña que se comprobó no es la de esa cuenta: no se usa.
  if (correoDelCodigo(datos.codigo) !== datos.email.trim().toLowerCase()) return ingreso;
  const verificacion = await resultado(authClient.verifyEmail({ query: { token: datos.codigo } }));
  // La contraseña es correcta: con un enlace vencido puede pedir otro.
  if (!verificacion.ok) return { ...verificacion, faltaVerificar: true as const };
  return entrar();
}

/**
 * El correo para el que es el código, o `null` si no se puede leer. El código es un JWT: lleva los
 * datos a la vista, en la segunda parte. La firma la controla Better Auth al usarlo.
 */
function correoDelCodigo(codigo: string): string | null {
  try {
    const parte = codigo.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(parte), (letra) => letra.charCodeAt(0));
    const { email } = JSON.parse(new TextDecoder().decode(bytes));
    return typeof email === "string" ? email.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** Manda de nuevo el correo para verificar la cuenta (#115). */
export async function reenviarVerificacion(datos: { email: string; volver?: string | null }) {
  return resultado(
    authClient.sendVerificationEmail({
      email: datos.email.trim(),
      callbackURL: direccionParaVerificar(datos.volver),
    }),
    MENSAJE_GENERAL_DE_CORREO,
  );
}

/**
 * Manda el correo para elegir una contraseña nueva (#115). Devuelve `ok` aunque no haya una cuenta
 * con ese correo, para no revelar quién está registrado.
 */
export async function pedirCambioDeContrasena(email: string) {
  return resultado(
    authClient.requestPasswordReset({ email: email.trim(), redirectTo: RUTA_NUEVA_CONTRASENA }),
    MENSAJE_GENERAL_DE_CORREO,
  );
}

/** Cambia la contraseña con el código (`token`) del enlace que llegó por correo (#115). */
export async function cambiarContrasena(datos: { token: string; contrasena: string }) {
  return resultado(
    authClient.resetPassword({ token: datos.token, newPassword: datos.contrasena }),
    MENSAJE_GENERAL_DE_CORREO,
  );
}
