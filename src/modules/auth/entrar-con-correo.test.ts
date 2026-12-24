import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplaza el cliente de Better Auth: el test solo revisa qué le piden las funciones
// y qué mensaje devuelven según la respuesta.
const signUpEmail = vi.fn();
const signInEmail = vi.fn();
const sendVerificationEmail = vi.fn();
const verifyEmail = vi.fn();
const requestPasswordReset = vi.fn();
const resetPassword = vi.fn();
vi.mock("@/shared/auth/client", () => ({
  authClient: {
    signUp: { email: signUpEmail },
    signIn: { email: signInEmail },
    sendVerificationEmail,
    verifyEmail,
    requestPasswordReset,
    resetPassword,
  },
}));

const { cambiarContrasena, entrarConCorreo, pedirCambioDeContrasena, reenviarVerificacion, registrarseConCorreo } =
  await import("./entrar-con-correo");

beforeEach(() => {
  signUpEmail.mockReset().mockResolvedValue({ data: {}, error: null });
  for (const pedido of [signInEmail, sendVerificationEmail, verifyEmail, requestPasswordReset, resetPassword]) {
    pedido.mockReset().mockResolvedValue({ data: {}, error: null });
  }
});

describe("registrarseConCorreo", () => {
  it("registra con el nombre y el correo sin espacios de más", async () => {
    const resultado = await registrarseConCorreo({
      nombre: "  Vecina  ",
      email: " vecina@ejemplo.com ",
      contrasena: " clave con espacios ",
    });

    expect(resultado).toEqual({ ok: true });
    // La contraseña se manda tal cual: los espacios pueden ser parte de ella.
    expect(signUpEmail).toHaveBeenCalledWith({
      name: "Vecina",
      email: "vecina@ejemplo.com",
      password: " clave con espacios ",
      callbackURL: "/ingreso",
    });
  });

  it("el enlace del correo conserva el reclamo del que vino", async () => {
    await registrarseConCorreo({ nombre: "V", email: "v@ejemplo.com", contrasena: "x", volver: "/reclamos/12" });

    expect(signUpEmail.mock.calls[0][0].callbackURL).toBe("/ingreso?volver=%2Freclamos%2F12");
  });

  it.each([
    ["PASSWORD_TOO_SHORT", "La contraseña tiene que tener al menos 8 caracteres."],
    ["VALIDATION_ERROR", "Revisá que el correo esté bien escrito y que no falte ningún dato."],
  ])("con el error %s avisa: %s", async (code, mensaje) => {
    signUpEmail.mockResolvedValue({ data: null, error: { status: 400, code } });

    expect(await registrarseConCorreo({ nombre: "Vecina", email: "vecina@ejemplo.com", contrasena: "x" })).toEqual({
      ok: false,
      mensaje,
    });
  });
});

describe("entrarConCorreo", () => {
  it("entra con el correo sin espacios de más", async () => {
    const resultado = await entrarConCorreo({ email: " vecina@ejemplo.com ", contrasena: "una-clave-segura" });

    expect(resultado).toEqual({ ok: true });
    expect(signInEmail).toHaveBeenCalledWith({ email: "vecina@ejemplo.com", password: "una-clave-segura" });
  });

  it.each([
    [{ status: 401, code: "INVALID_EMAIL_OR_PASSWORD" }, "El correo o la contraseña no son correctos."],
    [{ status: 429 }, "Hubo demasiados intentos. Esperá un minuto y probá de nuevo."],
    [{ status: 500, code: "OTRO_ERROR" }, "No se pudo entrar. Probá de nuevo en unos minutos."],
  ])("con el error %o avisa: %s", async (error, mensaje) => {
    signInEmail.mockResolvedValue({ data: null, error });

    expect(await entrarConCorreo({ email: "vecina@ejemplo.com", contrasena: "x" })).toEqual({ ok: false, mensaje });
  });

  it("si falta verificar el correo lo indica, para ofrecer otro enlace", async () => {
    signInEmail.mockResolvedValue({ data: null, error: { status: 403, code: "EMAIL_NOT_VERIFIED" } });

    expect(await entrarConCorreo({ email: "vecina@ejemplo.com", contrasena: "x" })).toEqual({
      ok: false,
      mensaje: "Todavía no verificaste tu correo. Buscá el enlace que te mandamos o pedí otro.",
      faltaVerificar: true,
    });
  });

  // Un código con el formato del de Better Auth (un JWT), para el correo indicado.
  const codigoDe = (email: string) => `e30.${Buffer.from(JSON.stringify({ email })).toString("base64url")}.firma`;
  const CODIGO = codigoDe("v@ejemplo.com");
  const SIN_VERIFICAR = { data: null, error: { status: 403, code: "EMAIL_NOT_VERIFIED" } };

  it("con el código del enlace y la contraseña correcta, verifica el correo y entra (#115)", async () => {
    signInEmail.mockResolvedValueOnce(SIN_VERIFICAR);

    expect(await entrarConCorreo({ email: " V@ejemplo.com ", contrasena: "x", codigo: CODIGO })).toEqual({ ok: true });
    expect(verifyEmail).toHaveBeenCalledWith({ query: { token: CODIGO } });
    expect(signInEmail).toHaveBeenCalledTimes(2);
  });

  it("con una contraseña incorrecta no usa el código: la cuenta pudo crearla otra persona (#115)", async () => {
    signInEmail.mockResolvedValue({ data: null, error: { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" } });

    expect(await entrarConCorreo({ email: " V@ejemplo.com ", contrasena: "x", codigo: CODIGO })).toMatchObject({ ok: false });
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["es de otra cuenta", codigoDe("otra@ejemplo.com")],
    ["no se puede leer", "abc"],
  ])("no usa el código si %s, aunque la contraseña sea correcta (#115)", async (_caso, codigo) => {
    signInEmail.mockResolvedValue(SIN_VERIFICAR);

    expect(await entrarConCorreo({ email: "v@ejemplo.com", contrasena: "x", codigo })).toMatchObject({
      ok: false,
      faltaVerificar: true,
    });
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it.each(["TOKEN_EXPIRED", "INVALID_TOKEN"])("si el código falla con %s ofrece pedir otro enlace", async (code) => {
    signInEmail.mockResolvedValue(SIN_VERIFICAR);
    verifyEmail.mockResolvedValue({ data: null, error: { status: 401, code } });

    expect(await entrarConCorreo({ email: " V@ejemplo.com ", contrasena: "x", codigo: CODIGO })).toEqual({
      ok: false,
      mensaje: "El enlace venció o ya se usó. Pedí otro.",
      faltaVerificar: true,
    });
  });

  it("sin conexión avisa que no se pudo", async () => {
    signInEmail.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await entrarConCorreo({ email: "vecina@ejemplo.com", contrasena: "x" })).toEqual({
      ok: false,
      mensaje: "No se pudo entrar. Probá de nuevo en unos minutos.",
    });
  });
});

describe("los correos de la cuenta (#115)", () => {
  it("reenviarVerificacion pide otro enlace que vuelve al ingreso", async () => {
    expect(await reenviarVerificacion({ email: " vecina@ejemplo.com ", volver: "/reclamos/12" })).toEqual({ ok: true });
    expect(sendVerificationEmail).toHaveBeenCalledWith({
      email: "vecina@ejemplo.com",
      callbackURL: "/ingreso?volver=%2Freclamos%2F12",
    });
  });

  it("pedirCambioDeContrasena pide un enlace a la pantalla de la contraseña nueva", async () => {
    expect(await pedirCambioDeContrasena(" vecina@ejemplo.com ")).toEqual({ ok: true });
    expect(requestPasswordReset).toHaveBeenCalledWith({
      email: "vecina@ejemplo.com",
      redirectTo: "/ingreso/nueva-contrasena",
    });
  });

  it("cambiarContrasena manda el código del enlace y la contraseña tal cual", async () => {
    expect(await cambiarContrasena({ token: "abc", contrasena: " con espacios " })).toEqual({ ok: true });
    expect(resetPassword).toHaveBeenCalledWith({ token: "abc", newPassword: " con espacios " });
  });

  it.each([
    [{ status: 400, code: "INVALID_TOKEN" }, "El enlace venció o ya se usó. Pedí otro."],
    [{ status: 400, code: "PASSWORD_TOO_SHORT" }, "La contraseña tiene que tener al menos 8 caracteres."],
    [{ status: 500 }, "No se pudo completar el pedido. Probá de nuevo en unos minutos."],
  ])("con el error %o avisa: %s", async (error, mensaje) => {
    resetPassword.mockResolvedValue({ data: null, error });

    expect(await cambiarContrasena({ token: "abc", contrasena: "x" })).toEqual({ ok: false, mensaje });
  });
});
