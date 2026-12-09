import { authClient } from "@/shared/auth/client";
import { RUTA_DESPUES_DE_ENTRAR } from "./rules";

/**
 * Inicia el ingreso con Google desde el navegador: lleva al usuario a la pantalla de Google
 * y, al volver, a `destino` con la sesión iniciada. Si es la primera vez, queda registrado como vecino.
 * La usa el botón "Entrar con Google" de la pantalla de ingreso (A4). Por defecto vuelve a
 * `RUTA_DESPUES_DE_ENTRAR`, que lleva a cada uno a la pantalla principal de su rol (A6).
 *
 * `destino` tiene que ser una ruta de la app: Better Auth rechaza las direcciones de otros sitios.
 * Esa protección se apaga cuando `NODE_ENV=test`, así que los tests de Vitest no la cubren.
 *
 * Si el ingreso falla en Google (por ejemplo, la persona cancela), vuelve a la pantalla de ingreso
 * con `?error=...`, que muestra el aviso en castellano. Sin esto, Better Auth mostraría su propia
 * página de error, en inglés.
 */
export async function entrarConGoogle(destino = RUTA_DESPUES_DE_ENTRAR) {
  const { error } = await authClient.signIn.social({
    provider: "google",
    callbackURL: destino,
    errorCallbackURL: "/ingreso",
  });
  if (error) throw new Error(error.message ?? "No se pudo iniciar el ingreso con Google");
}
