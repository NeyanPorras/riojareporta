// Ayudas para los tests de integración que pasan por el ingreso con Google.
// Google se reemplaza por un `fetch` simulado: los tests no salen a internet ni necesitan credenciales reales.
import { expect, vi } from "vitest";
import type { auth as Auth } from "@/shared/auth";

export const ORIGEN = "http://localhost:3000";
export const ID_CLIENTE_GOOGLE = "id-cliente-de-prueba.apps.googleusercontent.com";

// Variables de entorno que necesitan Better Auth y Google. Se llama antes de importar `@/shared/auth`.
export function configurarEntorno() {
  vi.stubEnv("BETTER_AUTH_SECRET", "clave-solo-para-tests");
  vi.stubEnv("BETTER_AUTH_URL", ORIGEN);
  vi.stubEnv("GOOGLE_CLIENT_ID", ID_CLIENTE_GOOGLE);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secreto-de-prueba");
}

// Perfil que "devuelve Google" en el id_token.
export const PERFIL_GOOGLE = {
  sub: "108123456789",
  email: "vecina@gmail.com",
  email_verified: true,
  name: "Vecina de La Rioja",
  picture: "https://lh3.googleusercontent.com/foto-de-prueba",
};

// Un id_token con el formato de Google (header.payload.firma). En el flujo de código, Better Auth
// lo recibe directo del servidor de Google y solo lo decodifica, así que la firma no se verifica.
function idToken(perfil: Record<string, unknown>) {
  const parte = (datos: object) => Buffer.from(JSON.stringify(datos)).toString("base64url");
  const ahora = Math.floor(Date.now() / 1000);
  return [
    parte({ alg: "RS256", typ: "JWT", kid: "clave-de-prueba" }),
    parte({ iss: "https://accounts.google.com", aud: ID_CLIENTE_GOOGLE, iat: ahora, exp: ahora + 3600, ...perfil }),
    "firma",
  ].join(".");
}

// Simula el servidor de tokens de Google y guarda los pedidos que recibe.
export function simularGoogle(perfil: Record<string, unknown> = PERFIL_GOOGLE) {
  const pedidos: URLSearchParams[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, opciones) => {
    const url = entrada instanceof Request ? entrada.url : String(entrada);
    if (url !== "https://oauth2.googleapis.com/token") throw new Error(`Pedido inesperado a ${url}`);
    pedidos.push(new URLSearchParams(String(opciones?.body)));
    return Response.json({
      access_token: "token-de-acceso",
      expires_in: 3599,
      scope: "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
      token_type: "Bearer",
      id_token: idToken(perfil),
    });
  });
  return pedidos;
}

// Paso 1: el navegador pide entrar con Google. Devuelve la dirección de Google y las cookies del pedido.
export async function pedirIngresoConGoogle(auth: typeof Auth) {
  const respuesta = await auth.handler(
    new Request(`${ORIGEN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { origin: ORIGEN, "content-type": "application/json" },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    }),
  );
  expect(respuesta.status).toBe(200);
  const { url } = (await respuesta.json()) as { url: string };
  return { google: new URL(url), cookies: cookiesDe(respuesta) };
}

// Paso 2: Google devuelve al usuario a la app con un código y el mismo `state`.
export function volverDeGoogle(auth: typeof Auth, cookies: string, parametros: Record<string, string>) {
  const url = new URL(`${ORIGEN}/api/auth/callback/google`);
  for (const [clave, valor] of Object.entries(parametros)) url.searchParams.set(clave, valor);
  return auth.handler(new Request(url, { headers: { cookie: cookies } }));
}

// Los dos pasos seguidos, con Google simulado.
export async function ingresarConGoogle(auth: typeof Auth, perfil?: Record<string, unknown>) {
  const pedidos = simularGoogle(perfil);
  const { google, cookies } = await pedirIngresoConGoogle(auth);
  const respuesta = await volverDeGoogle(auth, cookies, {
    code: "codigo-de-google",
    state: google.searchParams.get("state")!,
  });
  return { respuesta, pedidos, google };
}

// Las cookies que guardaría el navegador, listas para mandarlas en el próximo pedido.
export function cookiesDe(respuesta: Response) {
  return respuesta.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}
