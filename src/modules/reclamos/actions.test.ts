import { beforeEach, describe, expect, it, vi } from "vitest";

// Se reemplazan el control de acceso y el almacenamiento: el test solo revisa qué pide la acción
// y qué devuelve. Los controles de acceso se prueban en `src/shared/auth/requerir.int.test.ts`.
const requerirRol = vi.fn();
const crearUrlDeSubida = vi.fn();
vi.mock("@/shared/auth", () => ({ requerirRol }));
vi.mock("@/shared/storage", () => ({ obtenerAlmacenamiento: () => ({ crearUrlDeSubida }) }));
// `crearReclamo`, del mismo archivo, usa la base: acá no se llama, y se prueba contra la base real
// en `crear-reclamo.int.test.ts`.
vi.mock("@/shared/db", () => ({ db: {} }));
// El límite por vecino y la limpieza de fotos sin usar usan la base: se prueban contra la base real
// en `subidas.int.test.ts`. Acá el vecino nunca llega al límite, y la limpieza no se corre.
vi.mock("./subidas", () => ({ anotarSubida: async () => true, limpiarFotosSinUsar: vi.fn(), olvidarSubidas: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));

const { pedirUrlDeSubidaDeFoto } = await import("./actions");

beforeEach(() => {
  requerirRol.mockReset().mockResolvedValue({ id: "vecino-1", rol: "vecino" });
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
  ])("entrega la URL para una foto %s, guardada con extensión .%s", async (tipo, extension) => {
    const resultado = await pedirUrlDeSubidaDeFoto(tipo);

    const ruta: string = crearUrlDeSubida.mock.calls[0][0].ruta;
    expect(ruta).toMatch(new RegExp(`^reclamos/[0-9a-f-]{36}\\.${extension}$`));
    expect(crearUrlDeSubida).toHaveBeenCalledWith({ ruta, tipo });
    expect(resultado).toEqual({
      ok: true,
      url: `https://almacenamiento/firmada/${ruta}`,
      enlace: `https://almacenamiento/publica/${ruta}`,
    });
  });

  it("el enlace público no muestra quién subió la foto", async () => {
    const resultado = await pedirUrlDeSubidaDeFoto("image/jpeg");

    expect(crearUrlDeSubida.mock.calls[0][0].ruta).not.toContain("vecino-1");
    expect(resultado.ok && resultado.enlace).not.toContain("vecino-1");
  });

  it("usa un nombre distinto para cada foto, así una no reemplaza a otra", async () => {
    await pedirUrlDeSubidaDeFoto("image/jpeg");
    await pedirUrlDeSubidaDeFoto("image/jpeg");

    const [primera, segunda] = crearUrlDeSubida.mock.calls.map(([{ ruta }]) => ruta);
    expect(primera).not.toBe(segunda);
  });

  it("solo la puede pedir un vecino", async () => {
    await pedirUrlDeSubidaDeFoto("image/jpeg");

    expect(requerirRol).toHaveBeenCalledWith("vecino");
  });

  it("sin sesión o con otro rol, corta sin entregar la URL", async () => {
    // `requerirRol` envía al ingreso o lanza `AccesoDenegado`: en los dos casos corta con un error.
    const corte = new Error("AccesoDenegado");
    requerirRol.mockRejectedValue(corte);

    await expect(pedirUrlDeSubidaDeFoto("image/jpeg")).rejects.toBe(corte);
    expect(crearUrlDeSubida).not.toHaveBeenCalled();
  });

  it.each(["image/gif", "application/pdf", "image/svg+xml", "toString", ""])("rechaza el tipo «%s»", async (tipo) => {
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
