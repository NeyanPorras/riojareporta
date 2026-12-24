import { after } from "next/server";
import { createTransport } from "nodemailer";
import { leerConfiguracionDeCorreo } from "./configuracion";
import { htmlDelCorreo, textoDelCorreo, type Correo } from "./contenido";

export type { Correo } from "./contenido";

// Sin esto, nodemailer espera hasta 2 minutos a un servidor que no responde.
const ESPERA_MAXIMA_MS = 15_000;

/**
 * Envía un correo con el servidor SMTP de las variables `SMTP_*`. Se leen en cada envío.
 *
 * Sin configurar, en desarrollo muestra el correo en la terminal, con su enlace, para poder probar
 * sin una cuenta de correo. En producción lanza un error: los enlaces dan acceso a la cuenta, así
 * que nunca se escriben en los registros del servidor.
 */
export async function enviarCorreo(correo: Correo): Promise<void> {
  const configuracion = leerConfiguracionDeCorreo(process.env);
  if (!configuracion) {
    if (process.env.NODE_ENV === "production") {
      throw new Error('No se pudo enviar un correo: falta SMTP_HOST (ver "Envío de correos" en el README).');
    }
    console.warn(
      `[correo] Sin SMTP_HOST no se envía nada. Este es el correo:\nPara: ${correo.para}\nAsunto: ${correo.asunto}\n\n${textoDelCorreo(correo)}\n`,
    );
    return;
  }

  const { servidor, puerto, cifradoDesdeElInicio, exigirCifrado, credenciales, remitente } = configuracion;
  const transporte = createTransport({
    host: servidor,
    port: puerto,
    secure: cifradoDesdeElInicio,
    requireTLS: exigirCifrado,
    auth: credenciales && { user: credenciales.usuario, pass: credenciales.contrasena },
    connectionTimeout: ESPERA_MAXIMA_MS,
    greetingTimeout: ESPERA_MAXIMA_MS,
    socketTimeout: ESPERA_MAXIMA_MS,
  });
  await transporte.sendMail({
    from: { name: "RiojaReporta", address: remitente },
    to: correo.para,
    subject: correo.asunto,
    text: textoDelCorreo(correo),
    html: htmlDelCorreo(correo),
  });
}

/** El motivo de la falla. El mensaje de nodemailer puede traer la dirección, así que se usa su código. */
function motivo(error: unknown): string {
  if (!(error instanceof Error)) return "error desconocido";
  const { code, responseCode } = error as { code?: string; responseCode?: number };
  return code ? [code, responseCode].filter(Boolean).join(" ") : error.message;
}

/**
 * Envía un correo sin que la respuesta lo espere. Si esperara, un pedido con un correo registrado
 * tardaría más que uno sin registrar, y esa diferencia revelaría quién tiene cuenta. Si el envío
 * falla, queda en los registros del servidor, sin la dirección ni el enlace.
 */
export function enviarCorreoSinEsperar(correo: Correo): void {
  const envio = enviarCorreo(correo).catch((error: unknown) => {
    console.error(`[correo] No se pudo enviar "${correo.asunto}":`, motivo(error));
  });
  try {
    // Le avisa a Next.js que no corte el proceso hasta que termine el envío.
    after(() => envio);
  } catch {
    // Fuera de un pedido (los scripts y los tests) `after` no se puede usar. El envío sigue igual.
  }
}
