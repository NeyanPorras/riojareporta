import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplaza el cliente de Better Auth: el test solo revisa qué le piden las funciones
// y qué mensaje devuelven según la respuesta.
const signUpEmail = vi.fn();
const signInEmail = vi.fn();
vi.mock("@/shared/auth/client", () => ({
  authClient: { signUp: { email: signUpEmail }, signIn: { email: signInEmail } },
}));

const { entrarConCorreo, registrarseConCorreo } = await import("./entrar-con-correo");

beforeEach(() => {
  signUpEmail.mockReset().mockResolvedValue({ data: {}, error: null });
  signInEmail.mockReset().mockResolvedValue({ data: {}, error: null });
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
    });
  });

  it.each([
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "Ya hay una cuenta con ese correo. Probá entrar."],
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
});
