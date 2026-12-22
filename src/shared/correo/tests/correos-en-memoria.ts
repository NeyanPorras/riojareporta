// Transporte de prueba para los tests de integración (#115): guarda los correos en memoria en lugar
// de enviarlos. El test que lo usa reemplaza nodemailer:
//
//   vi.mock("nodemailer", async () => (await import("@/shared/correo/tests/correos-en-memoria")).nodemailerDePrueba);
import { expect, vi } from "vitest";

export type CorreoEnviado = { to: string; subject: string; text: string };

export const correosEnviados: CorreoEnviado[] = [];

export const nodemailerDePrueba = {
  createTransport: () => ({
    sendMail: async (correo: CorreoEnviado) => {
      correosEnviados.push(correo);
    },
  }),
};

/** Las variables de un servidor que no existe: con el transporte de prueba nunca se usa. */
export function configurarCorreoDePrueba() {
  vi.stubEnv("SMTP_HOST", "smtp.invalid");
  vi.stubEnv("SMTP_USER", "");
  vi.stubEnv("SMTP_PASSWORD", "");
  vi.stubEnv("SMTP_FROM", "riojareporta@ejemplo.com");
}

/** Espera a que llegue el correo número `cantidad` (el envío no demora la respuesta) y lo devuelve. */
export async function esperarCorreo(cantidad = 1): Promise<CorreoEnviado> {
  await vi.waitFor(() => expect(correosEnviados).toHaveLength(cantidad));
  return correosEnviados[cantidad - 1];
}

/** El enlace que trae el correo. */
export function enlaceDe(correo: CorreoEnviado): string {
  const enlace = correo.text.match(/https?:\/\/\S+/)?.[0];
  if (!enlace) throw new Error("El correo no trae ningún enlace.");
  return enlace;
}
