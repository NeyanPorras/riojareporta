// Test de integración del ingreso con correo y contraseña: registro, ingreso y errores,
// contra la base de tests real (`npm run test:int`).
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cuenta, sesion, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { configurarEntorno, cookiesDe, ingresarConGoogle, ORIGEN, PERFIL_GOOGLE } from "./tests/google-simulado";

configurarEntorno();

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

beforeEach(limpiarBase);
afterEach(() => {
  vi.restoreAllMocks();
});

const VECINA = { name: "Vecina de La Rioja", email: "vecina@ejemplo.com", password: "una-clave-segura" };

// Llama a la API de Better Auth como lo haría el navegador.
function pedir(ruta: string, datos: Record<string, unknown>, cookie?: string) {
  return auth.handler(
    new Request(`${ORIGEN}/api/auth/${ruta}`, {
      method: "POST",
      headers: { origin: ORIGEN, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(datos),
    }),
  );
}
const registrarse = (datos: Record<string, unknown> = VECINA) => pedir("sign-up/email", datos);
const entrar = (email: string, password: string) => pedir("sign-in/email", { email, password });

// El usuario de la sesión, según la API, con la cookie que guardaría el navegador.
async function usuarioDeLaSesion(respuesta: Response) {
  const sesionActual = await auth.handler(
    new Request(`${ORIGEN}/api/auth/get-session`, { headers: { cookie: cookiesDe(respuesta) } }),
  );
  return ((await sesionActual.json()) as { user: { email: string } } | null)?.user;
}

describe("registro con correo y contraseña", () => {
  it("registra al usuario como vecino, sin área, y le abre una sesión", async () => {
    const respuesta = await registrarse();

    expect(respuesta.status).toBe(200);
    expect(await usuarioDeLaSesion(respuesta)).toMatchObject({ email: VECINA.email });

    const usuarios = await db.select().from(usuario);
    expect(usuarios).toHaveLength(1);
    expect(usuarios[0]).toMatchObject({
      nombre: VECINA.name,
      email: VECINA.email,
      // La app no envía correos, así que el correo queda sin verificar.
      emailVerificado: false,
      rol: "vecino",
      areaId: null,
    });

    const [credencial] = await db.select().from(cuenta).where(eq(cuenta.usuarioId, usuarios[0].id));
    expect(credencial).toMatchObject({ proveedor: "credential" });
    // La contraseña se guarda cifrada, nunca tal cual.
    expect(credencial.contrasena).toBeTruthy();
    expect(credencial.contrasena).not.toContain(VECINA.password);
    expect(await db.select().from(sesion)).toHaveLength(1);
  });

  it("no deja elegir el rol ni el área al registrarse", async () => {
    const respuesta = await registrarse({ ...VECINA, rol: "administrador", areaId: 1 });

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ code: "FIELD_NOT_ALLOWED" });
    expect(await db.select().from(usuario)).toHaveLength(0);
  });

  it("no registra dos veces el mismo correo, aunque cambien las mayúsculas", async () => {
    await registrarse();

    const respuesta = await registrarse({ ...VECINA, email: "Vecina@Ejemplo.com", password: "otra-clave-segura" });

    expect(respuesta.status).toBe(422);
    expect(await respuesta.json()).toMatchObject({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" });
    expect(await db.select().from(usuario)).toHaveLength(1);
  });

  it.each([
    ["una contraseña de menos de 8 caracteres", { password: "corta12" }, "PASSWORD_TOO_SHORT"],
    // El formato del correo se controla al validar los datos del pedido, antes de buscar al usuario.
    ["un correo inválido", { email: "no-es-un-correo" }, "VALIDATION_ERROR"],
  ])("rechaza %s", async (_caso, cambios, codigo) => {
    const respuesta = await registrarse({ ...VECINA, ...cambios });

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ code: codigo });
    expect(await db.select().from(usuario)).toHaveLength(0);
  });
});

describe("ingreso con correo y contraseña", () => {
  it("con la contraseña correcta abre una sesión, aunque cambien las mayúsculas del correo", async () => {
    await registrarse();

    const respuesta = await entrar("VECINA@ejemplo.com", VECINA.password);

    expect(respuesta.status).toBe(200);
    expect(await usuarioDeLaSesion(respuesta)).toMatchObject({ email: VECINA.email });
    expect(await db.select().from(sesion)).toHaveLength(2);
  });

  it.each([
    ["la contraseña es incorrecta", VECINA.email, "otra-clave"],
    // Mismo error que con la contraseña incorrecta: no revela qué correos están registrados.
    ["el correo no está registrado", "nadie@ejemplo.com", VECINA.password],
  ])("no entra si %s", async (_caso, email, password) => {
    await registrarse();

    const respuesta = await entrar(email, password);

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ code: "INVALID_EMAIL_OR_PASSWORD" });
    expect(respuesta.headers.getSetCookie().join()).not.toContain("better-auth.session_token=");
    expect(await db.select().from(sesion)).toHaveLength(1);
  });

  it("quien entró con Google no tiene contraseña, así que no puede entrar con una", async () => {
    await ingresarConGoogle(auth);

    const respuesta = await entrar(PERFIL_GOOGLE.email, "cualquier-clave");

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ code: "INVALID_EMAIL_OR_PASSWORD" });
  });
});

describe("correo registrado por otra persona", () => {
  it("si alguien registra el correo de Gmail de otra persona, esa persona no entra con Google a la cuenta ajena", async () => {
    // Otra persona registra el correo de la vecina con una contraseña que conoce.
    await registrarse({ name: "Otra persona", email: PERFIL_GOOGLE.email, password: "clave-de-otra-persona" });

    // La vecina, dueña real del correo, entra con Google.
    const { respuesta } = await ingresarConGoogle(auth);

    // Better Auth no vincula Google con una cuenta cuyo correo nadie verificó.
    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get("location")).toContain("error=account_not_linked");
    expect(respuesta.headers.getSetCookie().join()).not.toContain("better-auth.session_token=");
    const cuentas = await db.select().from(cuenta);
    expect(cuentas.map((c) => c.proveedor)).toEqual(["credential"]);
  });
});
