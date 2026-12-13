// Que la app no arranque en producción con la clave de `.env.example` (#170). Esa clave está en el
// repositorio, así que es pública: con ella cualquiera puede firmar un enlace que marque como
// verificado un correo ajeno y saltear el control del alta de operadores (G10, #115). Better Auth
// solo rechaza su propia clave de ejemplo, no esta. La comprobación la corre `src/instrumentation-node.ts`
// (desde `register`, en `src/instrumentation.ts`) cuando arranca el servidor.

/** La clave de `BETTER_AUTH_SECRET` en `.env.example`. Sirve solo para desarrollo y para los tests. */
export const CLAVE_DE_EJEMPLO = "clave-solo-para-desarrollo-local-cambiar-en-produccion";

export const MENSAJE_CLAVE_DE_EJEMPLO =
  "BETTER_AUTH_SECRET tiene la clave de .env.example, que es pública porque está en el repositorio. " +
  "Generá una clave propia con `openssl rand -base64 32` y cargala en las variables del servidor " +
  '(ver "Publicar la app" en el README).';

type Variables = { [nombre: string]: string | undefined };

/**
 * Lanza un error si la app corre en producción con la clave de `.env.example`. En desarrollo y en
 * los tests no hace nada: ahí esa clave sigue sirviendo.
 */
export function comprobarClaveDeProduccion(variables: Variables): void {
  if (variables.NODE_ENV === "production" && variables.BETTER_AUTH_SECRET?.trim() === CLAVE_DE_EJEMPLO) {
    throw new Error(MENSAJE_CLAVE_DE_EJEMPLO);
  }
}
