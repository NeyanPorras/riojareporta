import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplazan la sesión y el almacenamiento: el test solo revisa qué pide la acción y qué devuelve.
const getSession = vi.fn();
const crearUrlDeSubida = vi.fn();
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/shared/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/shared/storage", () => ({ obtenerAlmacenamiento: () => ({ crearUrlDeSubida }) }));

const { pedirUrlDeSubidaDeFoto } = await import("./actions");

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: "vecino-1" } });
  crearUrlDeSubida.mockReset().mockImplementation(async ({ ruta }: { ruta: string }) => ({
    url: `https://almacenamiento/firmada/${ruta}`,
    enlace: `https://almacenamiento/publica/${ruta}`,
  }));
});

describe("pedirUrlDeSubidaDeFoto", () => {
  it.each([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
  ])("entrega la URL para una foto %s, guardada en la carpeta del vecino con extensión .%s", async (tipo, extension) => {
    const resultado = await pedirUrlDeSubidaDeFoto(tipo);

    const ruta: string = crearUrlDeSubida.mock.calls[0][0].ruta;
    expect(ruta).toMatch(new RegExp(`^reclamos/vecino-1/[0-9a-f-]{36}\\.${extension}$`));
    expect(crearUrlDeSubida).toHaveBeenCalledWith({ ruta, tipo });
    expect(resultado).toEqual({
      ok: true,
      url: `https://almacenamiento/firmada/${ruta}`,
      enlace: `https://almacenamiento/publica/${ruta}`,
    });
  });

  it("usa un nombre distinto para cada foto, así una no reemplaza a otra", async () => {
    await pedirUrlDeSubidaDeFoto("image/jpeg");
    await pedirUrlDeSubidaDeFoto("image/jpeg");

    const [primera, segunda] = crearUrlDeSubida.mock.calls.map(([{ ruta }]) => ruta);
    expect(primera).not.toBe(segunda);
  });

  it("no entrega la URL si no hay sesión", async () => {
    getSession.mockResolvedValue(null);

    expect(await pedirUrlDeSubidaDeFoto("image/jpeg")).toEqual({
      ok: false,
      mensaje: "Tenés que entrar para subir fotos.",
    });
    expect(crearUrlDeSubida).not.toHaveBeenCalled();
  });

  it.each(["image/gif", "application/pdf", "image/svg+xml", ""])("rechaza el tipo «%s»", async (tipo) => {
    expect(await pedirUrlDeSubidaDeFoto(tipo)).toEqual({
      ok: false,
      mensaje: "La foto tiene que ser una imagen JPG, PNG o WebP.",
    });
    expect(crearUrlDeSubida).not.toHaveBeenCalled();
  });

  it("avisa con un mensaje general si el almacenamiento falla", async () => {
    crearUrlDeSubida.mockRejectedValue(new Error("Falta la variable STORAGE_BUCKET"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await pedirUrlDeSubidaDeFoto("image/jpeg")).toEqual({
      ok: false,
      mensaje: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos.",
    });
  });
});
