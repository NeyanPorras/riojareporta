import { authClient } from "@/shared/auth/client";

/**
 * Inicia el ingreso con Google desde el navegador: lleva al usuario a la pantalla de Google
 * y, al volver, a `destino` con la sesión iniciada. Si es la primera vez, queda registrado como vecino.
 * La usa el botón "Entrar con Google" de la pantalla de ingreso (A4).
 */
export async function entrarConGoogle(destino = "/") {
  const { error } = await authClient.signIn.social({ provider: "google", callbackURL: destino });
  if (error) throw new Error(error.message ?? "No se pudo iniciar el ingreso con Google");
}
