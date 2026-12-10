import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplaza el cliente de Better Auth: el test solo revisa qué devuelve la función
// según la respuesta. Que la sesión se borre de verdad lo prueba `e2e/perfil.spec.ts`.
const signOut = vi.fn();
vi.mock("@/shared/auth/client", () => ({ authClient: { signOut } }));

const { cerrarSesion } = await import("./cerrar-sesion");

const MENSAJE = "No se pudo cerrar la sesión. Revisá la conexión y probá de nuevo.";

beforeEach(() => {
  signOut.mockReset().mockResolvedValue({ data: { success: true }, error: null });
});

describe("cerrarSesion", () => {
  it("pide a Better Auth que cierre la sesión", async () => {
    expect(await cerrarSesion()).toEqual({ ok: true });
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("si el servidor responde con un error, avisa", async () => {
    signOut.mockResolvedValue({ data: null, error: { status: 500 } });

    expect(await cerrarSesion()).toEqual({ ok: false, mensaje: MENSAJE });
  });

  it("si no hay conexión, avisa en lugar de fallar", async () => {
    signOut.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await cerrarSesion()).toEqual({ ok: false, mensaje: MENSAJE });
  });
});
