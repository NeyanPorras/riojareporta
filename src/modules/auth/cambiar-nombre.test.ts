import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplaza el cliente de Better Auth: el test solo revisa qué pide y qué devuelve la función.
// Que el nombre cambie de verdad lo prueba `e2e/perfil.spec.ts`.
const updateUser = vi.fn();
vi.mock("@/shared/auth/client", () => ({ authClient: { updateUser } }));

const { cambiarNombre } = await import("./cambiar-nombre");

const MENSAJE = "No se pudo guardar el nombre. Revisá la conexión y probá de nuevo.";

beforeEach(() => {
  updateUser.mockReset().mockResolvedValue({ data: { status: true }, error: null });
});

describe("cambiarNombre", () => {
  it("guarda el nombre sin los espacios de los costados", async () => {
    expect(await cambiarNombre("  Ana Pérez ")).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledExactlyOnceWith({ name: "Ana Pérez" });
  });

  it.each(["", "   "])("con el nombre vacío (%j) avisa, sin pedir nada al servidor", async (nombre) => {
    expect(await cambiarNombre(nombre)).toEqual({ ok: false, mensaje: "Escribí tu nombre." });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("si el servidor rechaza el nombre, muestra su aviso", async () => {
    const message = "Podés volver a cambiar tu nombre desde el 23/01/2027 15:30.";
    updateUser.mockResolvedValue({ data: null, error: { status: 400, code: "NOMBRE_RECHAZADO", message } });

    expect(await cambiarNombre("Ana")).toEqual({ ok: false, mensaje: message });
  });

  it("si el servidor responde con otro error, avisa", async () => {
    updateUser.mockResolvedValue({ data: null, error: { status: 500, message: "Internal error" } });

    expect(await cambiarNombre("Ana")).toEqual({ ok: false, mensaje: MENSAJE });
  });

  it("si no hay conexión, avisa en lugar de fallar", async () => {
    updateUser.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await cambiarNombre("Ana")).toEqual({ ok: false, mensaje: MENSAJE });
  });
});
