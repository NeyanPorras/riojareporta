// Test de integración del ingreso con Google, de punta a punta en el servidor: pedido de ingreso,
// vuelta desde Google y registro en la base de tests (`npm run test:int`).
// Google se reemplaza por un `fetch` simulado: el test no sale a internet ni necesita credenciales reales.
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cuenta, sesion, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";

const ORIGEN = "http://localhost:3000";
const ID_CLIENTE = "id-cliente-de-prueba.apps.googleusercontent.com";
vi.stubEnv("BETTER_AUTH_SECRET", "clave-solo-para-tests");
vi.stubEnv("BETTER_AUTH_URL", ORIGEN);
vi.stubEnv("GOOGLE_CLIENT_ID", ID_CLIENTE);
vi.stubEnv("GOOGLE_CLIENT_SECRET", "secreto-de-prueba");

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

beforeEach(limpiarBase);
afterEach(() => {
  vi.restoreAllMocks();
});

// Perfil que "devuelve Google" en el id_token.
const PERFIL = {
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
    parte({ iss: "https://accounts.google.com", aud: ID_CLIENTE, iat: ahora, exp: ahora + 3600, ...perfil }),
    "firma",
  ].join(".");
}

// Simula el servidor de tokens de Google y guarda los pedidos que recibe.
function simularGoogle(perfil: Record<string, unknown> = PERFIL) {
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
async function pedirIngreso() {
  const respuesta = await auth.handler(
    new Request(`${ORIGEN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { origin: ORIGEN, "content-type": "application/json" },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    }),
  );
  expect(respuesta.status).toBe(200);
  const { url } = (await respuesta.json()) as { url: string };
  const cookies = respuesta.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { google: new URL(url), cookies };
}

// Paso 2: Google devuelve al usuario a la app con un código y el mismo `state`.
function volverDeGoogle(cookies: string, parametros: Record<string, string>) {
  const url = new URL(`${ORIGEN}/api/auth/callback/google`);
  for (const [clave, valor] of Object.entries(parametros)) url.searchParams.set(clave, valor);
  return auth.handler(new Request(url, { headers: { cookie: cookies } }));
}

async function ingresarConGoogle(perfil?: Record<string, unknown>) {
  const pedidos = simularGoogle(perfil);
  const { google, cookies } = await pedirIngreso();
  const respuesta = await volverDeGoogle(cookies, { code: "codigo-de-google", state: google.searchParams.get("state")! });
  return { respuesta, pedidos, google };
}

describe("ingreso con Google", () => {
  it("el pedido de ingreso lleva a la pantalla de Google con los datos de la app", async () => {
    const { google } = await pedirIngreso();

    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("client_id")).toBe(ID_CLIENTE);
    expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGEN}/api/auth/callback/google`);
    expect(google.searchParams.get("scope")?.split(" ")).toEqual(expect.arrayContaining(["openid", "email", "profile"]));
    expect(google.searchParams.get("prompt")).toBe("select_account");
    expect(google.searchParams.get("state")).toBeTruthy();
    // PKCE: el código que devuelve Google no sirve sin el verificador que guardó la app.
    expect(google.searchParams.get("code_challenge_method")).toBe("S256");
  });

  it("la primera vez registra al usuario como vecino, sin área, y le abre una sesión", async () => {
    const { respuesta, pedidos, google } = await ingresarConGoogle();

    // Vuelve a la página pedida con la cookie de sesión.
    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get("location")).toBe("/");
    expect(respuesta.headers.getSetCookie().join()).toContain("better-auth.session_token=");

    // La app canjeó el código con su secreto y el verificador de PKCE.
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].get("code")).toBe("codigo-de-google");
    expect(pedidos[0].get("code_verifier")).toBeTruthy();
    expect(pedidos[0].get("redirect_uri")).toBe(google.searchParams.get("redirect_uri"));

    const usuarios = await db.select().from(usuario);
    expect(usuarios).toHaveLength(1);
    expect(usuarios[0]).toMatchObject({
      nombre: PERFIL.name,
      email: PERFIL.email,
      emailVerificado: true,
      imagen: PERFIL.picture,
      rol: "vecino",
      areaId: null,
    });

    const cuentas = await db.select().from(cuenta).where(eq(cuenta.usuarioId, usuarios[0].id));
    expect(cuentas).toEqual([expect.objectContaining({ proveedor: "google", idEnProveedor: PERFIL.sub, contrasena: null })]);
    expect(await db.select().from(sesion).where(eq(sesion.usuarioId, usuarios[0].id))).toHaveLength(1);
  });

  it("si vuelve a entrar, usa el mismo usuario y no crea otro", async () => {
    await ingresarConGoogle();
    const { respuesta } = await ingresarConGoogle();

    expect(respuesta.status).toBe(302);
    expect(await db.select().from(usuario)).toHaveLength(1);
    expect(await db.select().from(cuenta)).toHaveLength(1);
    expect(await db.select().from(sesion)).toHaveLength(2);
  });

  it("no registra a nadie si la vuelta no tiene el `state` del pedido", async () => {
    const pedidos = simularGoogle();
    const { cookies } = await pedirIngreso();

    const respuesta = await volverDeGoogle(cookies, { code: "codigo-de-google", state: "state-falso" });

    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get("location")).toContain("error=");
    expect(pedidos).toHaveLength(0);
    expect(await db.select().from(usuario)).toHaveLength(0);
  });

  it("no registra a nadie si el usuario cancela en Google", async () => {
    const pedidos = simularGoogle();
    const { google, cookies } = await pedirIngreso();

    const respuesta = await volverDeGoogle(cookies, { error: "access_denied", state: google.searchParams.get("state")! });

    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get("location")).toContain("error=access_denied");
    expect(pedidos).toHaveLength(0);
    expect(await db.select().from(usuario)).toHaveLength(0);
  });
});
