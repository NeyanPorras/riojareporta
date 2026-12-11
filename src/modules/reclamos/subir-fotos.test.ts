import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoUrlDeSubida } from "./actions";
import { agregarFotos, type DependenciasSubida, type FotoSubida } from "./subir-fotos";

// Se reemplazan la compresión, la acción del servidor y la subida: el test revisa el orden
// de los pasos y qué fotos quedan agregadas en cada caso.

function archivo(nombre: string, tipo = "image/jpeg", tamano = 3_000_000) {
  return new File([new Uint8Array(tamano)], nombre, { type: tipo });
}

function fotoYaSubida(n: number): FotoSubida {
  return { enlace: `https://bucket/ya-${n}.jpg`, vistaPrevia: `blob:ya-${n}`, type: "image/jpeg", size: 100_000 };
}

let dependencias: DependenciasSubida & {
  comprimir: ReturnType<typeof vi.fn>;
  pedirUrl: ReturnType<typeof vi.fn>;
  subir: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  let numero = 0;
  dependencias = {
    // La compresión devuelve un JPG liviano, como `comprimirFoto`.
    comprimir: vi.fn(async (original: File) => archivo(original.name.replace(/\.\w+$/, ".jpg"), "image/jpeg", 200_000)),
    pedirUrl: vi.fn(async (): Promise<ResultadoUrlDeSubida> => {
      numero += 1;
      return { ok: true, url: `https://bucket/firmada/${numero}`, enlace: `https://bucket/publica/${numero}.jpg` };
    }),
    subir: vi.fn(async () => true),
    vistaPrevia: (foto: File) => `blob:${foto.name}`,
  };
});

describe("agregarFotos", () => {
  it("comprime cada foto, pide su URL con el tipo de la foto comprimida y la sube", async () => {
    const resultado = await agregarFotos([], [archivo("bache.heic", "image/png")], dependencias);

    expect(dependencias.comprimir).toHaveBeenCalledTimes(1);
    expect(dependencias.pedirUrl).toHaveBeenCalledWith("image/jpeg");
    const comprimida: File = await dependencias.comprimir.mock.results[0].value;
    expect(dependencias.subir).toHaveBeenCalledWith("https://bucket/firmada/1", comprimida);
    expect(resultado).toEqual({
      subidas: [{ enlace: "https://bucket/publica/1.jpg", vistaPrevia: "blob:bache.jpg", type: "image/jpeg", size: 200_000 }],
    });
  });

  it("sube varias fotos en el orden en que se eligieron", async () => {
    const resultado = await agregarFotos([], [archivo("a.jpg"), archivo("b.jpg"), archivo("c.jpg")], dependencias);

    expect(resultado.error).toBeUndefined();
    expect(resultado.subidas.map((f) => f.enlace)).toEqual([
      "https://bucket/publica/1.jpg",
      "https://bucket/publica/2.jpg",
      "https://bucket/publica/3.jpg",
    ]);
  });

  it("acepta fotos de más de 5 MB, porque se comprimen antes de validarlas", async () => {
    const resultado = await agregarFotos([], [archivo("celular.jpg", "image/jpeg", 8_000_000)], dependencias);

    expect(resultado.error).toBeUndefined();
    expect(resultado.subidas).toHaveLength(1);
  });

  it("no deja pasar de 3 fotos y no sube ninguna de las nuevas", async () => {
    const resultado = await agregarFotos([fotoYaSubida(1), fotoYaSubida(2)], [archivo("c.jpg"), archivo("d.jpg")], dependencias);

    expect(resultado).toEqual({ subidas: [], error: "Podés subir como máximo 3 fotos." });
    expect(dependencias.comprimir).not.toHaveBeenCalled();
    expect(dependencias.pedirUrl).not.toHaveBeenCalled();
  });

  it("si una foto no se puede leer, avisa y conserva las que ya se subieron", async () => {
    dependencias.comprimir
      .mockImplementationOnce(async () => archivo("a.jpg", "image/jpeg", 200_000))
      .mockRejectedValueOnce(new Error("No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP."));

    const resultado = await agregarFotos([], [archivo("a.jpg"), archivo("documento.pdf", "application/pdf")], dependencias);

    expect(resultado.subidas).toHaveLength(1);
    expect(resultado.error).toBe("No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP.");
    expect(dependencias.pedirUrl).toHaveBeenCalledTimes(1);
  });

  it("valida la foto comprimida con validarFotos antes de pedir la URL", async () => {
    dependencias.comprimir.mockResolvedValue(archivo("vacia.jpg", "image/jpeg", 0));

    const resultado = await agregarFotos([fotoYaSubida(1)], [archivo("vacia.jpg")], dependencias);

    expect(resultado).toEqual({ subidas: [], error: "La foto 2 está vacía." });
    expect(dependencias.pedirUrl).not.toHaveBeenCalled();
  });

  it("si el servidor no entrega la URL, muestra su mensaje y no sube", async () => {
    dependencias.pedirUrl.mockResolvedValue({ ok: false, mensaje: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos." });

    const resultado = await agregarFotos([], [archivo("a.jpg")], dependencias);

    expect(resultado).toEqual({ subidas: [], error: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos." });
    expect(dependencias.subir).not.toHaveBeenCalled();
  });

  it("si la subida falla, avisa qué foto no se subió y no la agrega", async () => {
    dependencias.subir.mockResolvedValue(false);

    const resultado = await agregarFotos([fotoYaSubida(1)], [archivo("a.jpg")], dependencias);

    expect(resultado).toEqual({
      subidas: [],
      error: "No se pudo subir la foto 2. Revisá la conexión y probá de nuevo.",
    });
  });
});
