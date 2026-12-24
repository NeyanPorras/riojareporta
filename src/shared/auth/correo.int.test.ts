// Test de integración del ingreso con correo y contraseña: registro, verificación del correo, ingreso,
// contraseña nueva y errores, contra la base de tests real (`npm run test:int`).
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cuenta, sesion, usuario, verificacion } from "@/shared/db/schema";
import {
  configurarCorreoDePrueba,
  correosEnviados,
  enlaceDe,
  esperarCorreo,
} from "@/shared/correo/tests/correos-en-memoria";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { configurarEntorno, cookiesDe, ingresarConGoogle, ORIGEN, PERFIL_GOOGLE } from "./tests/google-simulado";

vi.mock("nodemailer", async () => (await import("@/shared/correo/tests/correos-en-memoria")).nodemailerDePrueba);

configurarEntorno();
configurarCorreoDePrueba();

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

beforeEach(async () => {
  correosEnviados.length = 0;
  await limpiarBase();
});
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

const abrir = (enlace: string) => auth.handler(new Request(enlace));

// Usa el código del enlace, como hace la pantalla de ingreso después de aceptar la contraseña.
const verificar = (enlace: string) =>
  abrir(`${ORIGEN}/api/auth/verify-email?token=${new URL(enlace).searchParams.get("verificar")}`);

async function registrarseYVerificar(datos: Record<string, unknown> = VECINA) {
  await registrarse(datos);
  await verificar(enlaceDe(await esperarCorreo()));
  correosEnviados.length = 0;
}

// Pide otra contraseña, abre el enlace del correo y devuelve el código que recibe la pantalla.
async function pedirCodigo(email: string) {
  await pedir("request-password-reset", { email, redirectTo: "/ingreso/nueva-contrasena" });
  const respuesta = await abrir(enlaceDe(await esperarCorreo()));
  const destino = new URL(respuesta.headers.get("location")!, ORIGEN);
  expect(destino.pathname).toBe("/ingreso/nueva-contrasena");
  return destino.searchParams.get("token")!;
}

const estaVerificado = async (email: string) =>
  (await db.select({ si: usuario.emailVerificado }).from(usuario).where(eq(usuario.email, email)))[0].si;

// El usuario de la sesión, según la API, con la cookie que guardaría el navegador.
async function usuarioDeLaSesion(respuesta: Response) {
  const sesionActual = await auth.handler(
    new Request(`${ORIGEN}/api/auth/get-session`, { headers: { cookie: cookiesDe(respuesta) } }),
  );
  return ((await sesionActual.json()) as { user: { email: string } } | null)?.user;
}

describe("registro con correo y contraseña", () => {
  it("registra al usuario como vecino, sin área, con el correo sin verificar y sin abrirle una sesión", async () => {
    const respuesta = await registrarse();

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.getSetCookie().join()).not.toContain("better-auth.session_token=");

    const usuarios = await db.select().from(usuario);
    expect(usuarios).toHaveLength(1);
    expect(usuarios[0]).toMatchObject({
      nombre: VECINA.name,
      email: VECINA.email,
      emailVerificado: false,
      rol: "vecino",
      areaId: null,
    });

    const [credencial] = await db.select().from(cuenta).where(eq(cuenta.usuarioId, usuarios[0].id));
    expect(credencial).toMatchObject({ proveedor: "credential" });
    // La contraseña se guarda cifrada, nunca tal cual.
    expect(credencial.contrasena).toBeTruthy();
    expect(credencial.contrasena).not.toContain(VECINA.password);
    expect(await db.select().from(sesion)).toHaveLength(0);
  });

  it("no deja elegir el rol ni el área al registrarse", async () => {
    const respuesta = await registrarse({ ...VECINA, rol: "administrador", areaId: 1 });

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ code: "FIELD_NOT_ALLOWED" });
    expect(await db.select().from(usuario)).toHaveLength(0);
  });

  it("no registra dos veces el mismo correo, aunque cambien las mayúsculas, y le avisa solo al dueño", async () => {
    const primera = await registrarse();
    await esperarCorreo();

    const segunda = await registrarse({ ...VECINA, email: "Vecina@Ejemplo.com", password: "otra-clave-segura" });

    // La respuesta es igual a la de un correo nuevo: no revela quién está registrado.
    expect(segunda.status).toBe(primera.status);
    const cuerpos = [await primera.json(), await segunda.json()] as { token: null; user: Record<string, unknown> }[];
    const sinLoQueSiempreCambia = cuerpos.map(({ token, user }) => ({
      token,
      user: { ...user, id: "", createdAt: "", updatedAt: "" },
    }));
    expect(sinLoQueSiempreCambia[1]).toEqual(sinLoQueSiempreCambia[0]);
    expect(await db.select().from(usuario)).toHaveLength(1);

    const aviso = await esperarCorreo(2);
    expect(aviso).toMatchObject({ to: VECINA.email, subject: "Ya tenés una cuenta en RiojaReporta" });
    expect(enlaceDe(aviso)).toBe(`${ORIGEN}/ingreso`);
    // La contraseña del segundo intento no reemplaza a la primera.
    expect((await entrar(VECINA.email, "otra-clave-segura")).status).toBe(401);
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

describe("verificación del correo (#115)", () => {
  it("la cuenta no puede entrar hasta que se toca el enlace del correo", async () => {
    await registrarse({ ...VECINA, callbackURL: "/ingreso?volver=%2Freclamos%2F12" });
    const correo = await esperarCorreo();
    expect(correo).toMatchObject({ to: VECINA.email, subject: "Verificá tu correo en RiojaReporta" });

    const antes = await entrar(VECINA.email, VECINA.password);
    expect(antes.status).toBe(403);
    expect(await antes.json()).toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    expect(await db.select().from(sesion)).toHaveLength(0);

    // Lleva a la pantalla de ingreso, no a Better Auth: abrirlo no verifica nada (ver más abajo).
    const enlace = new URL(enlaceDe(correo));
    expect(enlace.origin + enlace.pathname).toBe(`${ORIGEN}/ingreso`);
    expect(enlace.searchParams.get("volver")).toBe("/reclamos/12");

    expect((await verificar(enlace.href)).status).toBe(200);
    expect(await estaVerificado(VECINA.email)).toBe(true);
    expect(await db.select().from(sesion)).toHaveLength(0);
    expect((await entrar(VECINA.email, VECINA.password)).status).toBe(200);
  });

  it("con un código cambiado no verifica nada", async () => {
    await registrarse();
    const enlace = enlaceDe(await esperarCorreo());

    const respuesta = await verificar(`${enlace}x`);

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ code: "INVALID_TOKEN" });
    expect(await estaVerificado(VECINA.email)).toBe(false);
  });

  it("manda otro enlace a quien lo pide, y responde igual si el correo no está registrado", async () => {
    await registrarse();
    await esperarCorreo();

    const conCuenta = await pedir("send-verification-email", { email: VECINA.email });
    const sinCuenta = await pedir("send-verification-email", { email: "nadie@ejemplo.com" });

    expect(await sinCuenta.json()).toEqual(await conCuenta.json());
    await verificar(enlaceDe(await esperarCorreo(2)));
    expect(await estaVerificado(VECINA.email)).toBe(true);
    expect(correosEnviados.map((correo) => correo.to)).toEqual([VECINA.email, VECINA.email]);
  });

  it("el correo no lleva el nombre: lo pudo escribir otra persona", async () => {
    await registrarse({ ...VECINA, name: "Ganaste un premio" });

    expect(JSON.stringify(await esperarCorreo())).not.toContain("Ganaste un premio");
  });
});

describe("contraseña nueva (#115)", () => {
  it("se elige desde el correo, cierra las sesiones abiertas y el enlace sirve una sola vez", async () => {
    await registrarseYVerificar();
    await entrar(VECINA.email, VECINA.password);
    const token = await pedirCodigo(VECINA.email);

    const respuesta = await pedir("reset-password", { token, newPassword: "mi-clave-nueva" });

    expect(respuesta.status).toBe(200);
    expect(await db.select().from(sesion)).toHaveLength(0);
    expect((await entrar(VECINA.email, VECINA.password)).status).toBe(401);
    expect((await entrar(VECINA.email, "mi-clave-nueva")).status).toBe(200);

    const otraVez = await pedir("reset-password", { token, newPassword: "otra-clave-mas" });
    expect(otraVez.status).toBe(400);
    expect(await otraVez.json()).toMatchObject({ code: "INVALID_TOKEN" });
  });

  it("no acepta una contraseña corta, y el enlace sigue sirviendo", async () => {
    await registrarseYVerificar();
    const token = await pedirCodigo(VECINA.email);

    const corta = await pedir("reset-password", { token, newPassword: "corta12" });
    expect(await corta.json()).toMatchObject({ code: "PASSWORD_TOO_SHORT" });
    expect((await pedir("reset-password", { token, newPassword: "mi-clave-nueva" })).status).toBe(200);
  });

  it("con un enlace vencido no cambia nada", async () => {
    await registrarseYVerificar();
    const token = await pedirCodigo(VECINA.email);
    await db.update(verificacion).set({ expiraEn: new Date(Date.now() - 1000) });

    const respuesta = await pedir("reset-password", { token, newPassword: "mi-clave-nueva" });

    expect(await respuesta.json()).toMatchObject({ code: "INVALID_TOKEN" });
    expect((await entrar(VECINA.email, VECINA.password)).status).toBe(200);
  });

  it("si el correo no está registrado responde lo mismo y no manda nada", async () => {
    await registrarseYVerificar();

    const sinCuenta = await pedir("request-password-reset", { email: "nadie@ejemplo.com" });
    const conCuenta = await pedir("request-password-reset", { email: VECINA.email });

    expect(sinCuenta.status).toBe(conCuenta.status);
    expect(await sinCuenta.json()).toEqual(await conCuenta.json());
    await esperarCorreo();
    expect(correosEnviados.map((correo) => correo.to)).toEqual([VECINA.email]);
  });
});

describe("ingreso con correo y contraseña", () => {
  it("con la contraseña correcta abre una sesión, aunque cambien las mayúsculas del correo", async () => {
    await registrarseYVerificar();

    const respuesta = await entrar("VECINA@ejemplo.com", VECINA.password);

    expect(respuesta.status).toBe(200);
    expect(await usuarioDeLaSesion(respuesta)).toMatchObject({ email: VECINA.email });
    expect(await db.select().from(sesion)).toHaveLength(1);
  });

  it.each([
    ["la contraseña es incorrecta", VECINA.email, "otra-clave"],
    // Mismo error que con la contraseña incorrecta: no revela qué correos están registrados.
    ["el correo no está registrado", "nadie@ejemplo.com", VECINA.password],
  ])("no entra si %s", async (_caso, email, password) => {
    await registrarseYVerificar();

    const respuesta = await entrar(email, password);

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ code: "INVALID_EMAIL_OR_PASSWORD" });
    expect(respuesta.headers.getSetCookie().join()).not.toContain("better-auth.session_token=");
    expect(await db.select().from(sesion)).toHaveLength(0);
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

  // La dueña cree que la cuenta es la que acaba de crear ella, y pide otro enlace.
  it("ningún correo que recibe la dueña trae un enlace que active la cuenta de la otra persona (#115)", async () => {
    await registrarse({ name: "Otra persona", email: VECINA.email, password: "clave-de-otra-persona" });
    await registrarse();
    await pedir("send-verification-email", { email: VECINA.email });
    await esperarCorreo(3);

    for (const correo of correosEnviados) expect(new URL(enlaceDe(correo)).pathname).toBe("/ingreso");
    // En el ingreso, su contraseña no es la de la cuenta: la pantalla no llega a usar el código.
    const respuesta = await entrar(VECINA.email, VECINA.password);
    expect(await respuesta.json()).toMatchObject({ code: "INVALID_EMAIL_OR_PASSWORD" });
    expect(await estaVerificado(VECINA.email)).toBe(false);
  });

  it("esa persona recupera su correo eligiendo una contraseña nueva, y la otra queda afuera (#115)", async () => {
    await registrarse({ name: "Otra persona", email: PERFIL_GOOGLE.email, password: "clave-de-otra-persona" });
    await esperarCorreo();
    correosEnviados.length = 0;

    const token = await pedirCodigo(PERFIL_GOOGLE.email);
    await pedir("reset-password", { token, newPassword: "clave-de-la-duena" });

    // El enlace le llegó a ella, así que el correo queda verificado.
    expect(await estaVerificado(PERFIL_GOOGLE.email)).toBe(true);
    expect((await entrar(PERFIL_GOOGLE.email, "clave-de-otra-persona")).status).toBe(401);
    expect((await entrar(PERFIL_GOOGLE.email, "clave-de-la-duena")).status).toBe(200);
    // Y ahora también puede entrar con Google, a la misma cuenta.
    const { respuesta } = await ingresarConGoogle(auth);
    expect(await usuarioDeLaSesion(respuesta)).toMatchObject({ email: PERFIL_GOOGLE.email });
    expect(await db.select().from(usuario)).toHaveLength(1);
    expect((await db.select().from(cuenta)).map((c) => c.proveedor).sort()).toEqual(["credential", "google"]);
  });
});
