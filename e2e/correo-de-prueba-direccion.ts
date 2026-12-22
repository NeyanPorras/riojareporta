// Direcciones del correo de prueba (`correo-de-prueba.ts`). Están aparte para que `playwright.config.ts`,
// los scripts y los tests las importen sin levantar el servidor.
export const PUERTO_SMTP = 9025;
export const PUERTO_BANDEJA_DE_CORREO = 9026;
export const DIRECCION_BANDEJA_DE_CORREO = `http://127.0.0.1:${PUERTO_BANDEJA_DE_CORREO}`;

/** Las variables con las que la app envía los correos al servidor de prueba, y nunca a uno real. */
export const VARIABLES_DE_CORREO_DE_PRUEBA = {
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: String(PUERTO_SMTP),
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  SMTP_FROM: "riojareporta@ejemplo.com",
};

/**
 * Espera el último correo que la app le mandó a `para` con un enlace que contenga `parte` (por
 * ejemplo, `/verify-email`), y devuelve ese enlace.
 */
export async function enlaceDelCorreo(para: string, parte: string): Promise<string> {
  const consulta = new URLSearchParams({ para, parte });
  for (let intento = 0; intento < 50; intento++) {
    const respuesta = await fetch(`${DIRECCION_BANDEJA_DE_CORREO}/enlace?${consulta}`);
    if (respuesta.ok) return respuesta.text();
    await new Promise((seguir) => setTimeout(seguir, 200));
  }
  throw new Error(`No llegó ningún correo para ${para} con un enlace a "${parte}".`);
}
