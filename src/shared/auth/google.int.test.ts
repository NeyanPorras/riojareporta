// Test de integración del ingreso con Google, de punta a punta en el servidor: pedido de ingreso,
// vuelta desde Google y registro en la base de tests (`npm run test:int`).
// Google se reemplaza por un `fetch` simulado: el test no sale a internet ni necesita credenciales reales.
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cuenta, sesion, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import {
  configurarEntorno,
  ID_CLIENTE_GOOGLE,
  ORIGEN,
  PERFIL_GOOGLE as PERFIL,
  pedirIngresoConGoogle,
  simularGoogle,
  volverDeGoogle as volverDeGoogleCon,
  ingresarConGoogle as ingresarConGoogleCon,
} from "./tests/google-simulado";

configurarEntorno();

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

beforeEach(limpiarBase);
afterEach(() => {
  vi.restoreAllMocks();
});

const pedirIngreso = () => pedirIngresoConGoogle(auth);
const volverDeGoogle = (cookies: string, parametros: Record<string, string>) => volverDeGoogleCon(auth, cookies, parametros);
const ingresarConGoogle = (perfil?: Record<string, unknown>) => ingresarConGoogleCon(auth, perfil);

describe("ingreso con Google", () => {
  it("el pedido de ingreso lleva a la pantalla de Google con los datos de la app", async () => {
    const { google } = await pedirIngreso();

    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("client_id")).toBe(ID_CLIENTE_GOOGLE);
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
