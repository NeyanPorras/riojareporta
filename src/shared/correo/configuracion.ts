// Configuración del envío de correos (#115). Es SMTP común, sin nada propio de un proveedor: para
// pasar de Gmail a otro servicio alcanza con cambiar estas variables (ver README, "Envío de correos").

type Variables = { [nombre: string]: string | undefined };

export type ConfiguracionDeCorreo = {
  servidor: string;
  puerto: number;
  /** Con el puerto 465 la conexión va cifrada desde el principio. */
  cifradoDesdeElInicio: boolean;
  /** Con otro puerto se exige pasar a una conexión cifrada (STARTTLS), salvo en la propia computadora. */
  exigirCifrado: boolean;
  credenciales?: { usuario: string; contrasena: string };
  remitente: string;
};

const EN_ESTA_COMPUTADORA = ["localhost", "127.0.0.1", "::1"];

/**
 * Lee las variables `SMTP_*`. Sin `SMTP_HOST` devuelve `null`: el envío no está configurado.
 * Si está configurado a medias lanza un error que dice qué falta, sin mostrar los valores.
 */
export function leerConfiguracionDeCorreo(variables: Variables): ConfiguracionDeCorreo | null {
  const servidor = variables.SMTP_HOST?.trim();
  if (!servidor) return null;

  const puerto = Number(variables.SMTP_PORT?.trim() || "465");
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error("SMTP_PORT tiene que ser un número de puerto, por ejemplo 465.");
  }

  const usuario = variables.SMTP_USER?.trim();
  const contrasena = variables.SMTP_PASSWORD?.trim();
  if (Boolean(usuario) !== Boolean(contrasena)) {
    throw new Error("Para enviar correos hay que cargar SMTP_USER y SMTP_PASSWORD, los dos.");
  }

  const remitente = variables.SMTP_FROM?.trim() || usuario;
  if (!remitente) throw new Error("Falta SMTP_FROM, la dirección desde la que se envían los correos.");

  const cifradoDesdeElInicio = puerto === 465;
  return {
    servidor,
    puerto,
    cifradoDesdeElInicio,
    exigirCifrado: !cifradoDesdeElInicio && !EN_ESTA_COMPUTADORA.includes(servidor),
    credenciales: usuario && contrasena ? { usuario, contrasena } : undefined,
    remitente,
  };
}
