// Registro de usuarios de prueba con sesión, para los scripts que preparan los tests de punta a
// punta (`preparar-base.ts` y `mis-reclamos-de-prueba.ts`). Llama a Better Auth desde el script, no
// con un pedido HTTP: el límite de intentos de Better Auth solo cuenta los pedidos HTTP (ver
// docs/pruebas.md). La cookie la firma Better Auth con BETTER_AUTH_SECRET, la misma clave que usa
// la app que se prueba.
import type { auth as Auth } from "@/shared/auth";
import { VARIABLES_DE_CORREO_DE_PRUEBA } from "./correo-de-prueba-direccion";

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

/** El correo de prueba de `registrarConSesion`: el formato está solo acá. */
function correoDePrueba(prefijo: string, unico: string) {
  return `e2e-${prefijo}-${unico}@ejemplo.com`;
}

/**
 * El patrón `like` de los correos que `registrarConSesion` arma con ese prefijo. Lo usa la
 * preparación para encontrar los usuarios de prueba de corridas anteriores: si cambia el formato del
 * correo, cambia también el patrón.
 */
export function patronDeCorreo(prefijo: string) {
  return correoDePrueba(prefijo, "%");
}

/**
 * Registra a alguien, da su correo por verificado (#115) y devuelve su id y el valor de la cookie de
 * su sesión. Si va a crear reclamos, el prefijo tiene que estar en `PREFIJOS_CON_RECLAMOS`.
 */
export async function registrarConSesion(auth: typeof Auth, nombre: string, prefijo: string) {
  // Al registrarse, la app manda un correo: que vaya al servidor de prueba y no a la cuenta del `.env`.
  Object.assign(process.env, VARIABLES_DE_CORREO_DE_PRUEBA);
  const email = correoDePrueba(prefijo, String(Date.now()));
  const { user } = await auth.api.signUpEmail({ body: { name: nombre, email, password: CLAVE_DE_PRUEBA } });
  await (await auth.$context).internalAdapter.updateUser(user.id, { emailVerified: true });
  return { id: user.id, email, valor: await otraSesion(auth, email) };
}

/**
 * Abre otra sesión de alguien que ya registró `registrarConSesion`, y devuelve el valor de su cookie.
 * Sirve para un test que cierra la sesión: cerrar sesión borra solo esa, y la que comparten los
 * demás tests sigue sirviendo.
 */
export async function otraSesion(auth: typeof Auth, email: string) {
  const { headers } = await auth.api.signInEmail({ body: { email, password: CLAVE_DE_PRUEBA }, returnHeaders: true });
  return valorDeLaCookie(headers);
}

const CLAVE_DE_PRUEBA = "una-clave-segura";

function valorDeLaCookie(headers: Headers) {
  // Cada `Set-Cookie` es "nombre=valor; Path=/; ...". El valor puede tener "=", así que se corta en el primero.
  const cookie = headers
    .getSetCookie()
    .map((linea) => linea.split(";")[0])
    .find((par) => par.startsWith(`${COOKIE_DE_SESION}=`));
  if (!cookie) throw new Error(`Better Auth no devolvió la cookie ${COOKIE_DE_SESION}.`);
  return cookie.slice(cookie.indexOf("=") + 1);
}
