// Registro de usuarios de prueba con sesión, para los scripts que preparan los tests de punta a
// punta (`preparar-base.ts` y `mis-reclamos-de-prueba.ts`). Llama a Better Auth desde el script, no
// con un pedido HTTP: el límite de intentos de Better Auth solo cuenta los pedidos HTTP (ver
// docs/pruebas.md). La cookie la firma Better Auth con BETTER_AUTH_SECRET, la misma clave que usa
// la app que se prueba.
import type { auth as Auth } from "@/shared/auth";

export const COOKIE_DE_SESION = "better-auth.session_token";

/**
 * Prefijos de correo de las vecinas que los tests registran para tener reclamos propios. Un script
 * nuevo que registre una vecina con reclamos usa uno de estos o agrega el suyo acá: antes de los
 * tests, `preparar-base.ts` borra los reclamos que quedaron de corridas cortadas buscando estos
 * correos (`reclamos-de-prueba-que-quedaron.ts`, #210). Con un prefijo que no está acá, se volverían
 * a acumular sin que falle nada.
 */
export const PREFIJOS_CON_RECLAMOS = {
  misReclamos: "mis-reclamos",
  sinReclamos: "sin-reclamos",
  recorrido: "recorrido",
} as const;

/** El patrón `like` de los correos que `registrarConSesion` arma con ese prefijo. */
export function patronDeCorreo(prefijo: string) {
  return `e2e-${prefijo}-%`;
}

/**
 * Registra a alguien y devuelve su id y el valor de la cookie de su sesión. Si va a crear reclamos,
 * el prefijo tiene que estar en `PREFIJOS_CON_RECLAMOS`.
 */
export async function registrarConSesion(auth: typeof Auth, nombre: string, prefijo: string) {
  const { headers, response } = await auth.api.signUpEmail({
    body: { name: nombre, email: `e2e-${prefijo}-${Date.now()}@ejemplo.com`, password: "una-clave-segura" },
    returnHeaders: true,
  });
  // Cada `Set-Cookie` es "nombre=valor; Path=/; ...". El valor puede tener "=", así que se corta en el primero.
  const cookie = headers
    .getSetCookie()
    .map((linea) => linea.split(";")[0])
    .find((par) => par.startsWith(`${COOKIE_DE_SESION}=`));
  if (!cookie) throw new Error(`Better Auth no devolvió la cookie ${COOKIE_DE_SESION}.`);
  return { id: response.user.id, valor: cookie.slice(cookie.indexOf("=") + 1) };
}
