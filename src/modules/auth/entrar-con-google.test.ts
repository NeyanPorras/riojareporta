import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplaza el cliente de Better Auth: el test solo revisa qué le pide `entrarConGoogle`.
const signInSocial = vi.fn();
vi.mock("@/shared/auth/client", () => ({ authClient: { signIn: { social: signInSocial } } }));

const { entrarConGoogle } = await import("./entrar-con-google");

beforeEach(() => {
  signInSocial.mockReset();
});

describe("entrarConGoogle", () => {
  it("pide el ingreso con Google, vuelve al paso que lleva a cada rol a su pantalla y, si falla, al ingreso", async () => {
    signInSocial.mockResolvedValue({ data: { url: "https://accounts.google.com/", redirect: true }, error: null });

    await entrarConGoogle();

    expect(signInSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/ingreso/continuar",
      errorCallbackURL: "/ingreso",
    });
  });

  it("vuelve a la página indicada", async () => {
    signInSocial.mockResolvedValue({ data: { url: "https://accounts.google.com/", redirect: true }, error: null });

    await entrarConGoogle("/mis-reclamos");

    expect(signInSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/mis-reclamos",
      errorCallbackURL: "/ingreso",
    });
  });

  it("avisa si Better Auth no pudo iniciar el ingreso", async () => {
    signInSocial.mockResolvedValue({ data: null, error: { status: 500, message: "CLIENT_ID_AND_SECRET_REQUIRED" } });

    await expect(entrarConGoogle()).rejects.toThrow("CLIENT_ID_AND_SECRET_REQUIRED");
  });
});
