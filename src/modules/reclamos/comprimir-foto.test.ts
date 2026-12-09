import { describe, expect, it, vi } from "vitest";
import {
  buscarCompresion,
  CALIDADES_JPG,
  comprimirFoto,
  LADO_MAXIMO_FOTO,
  medidasReducidas,
  nombreJpg,
  TAMANO_OBJETIVO_FOTO,
  type CodificarJpg,
} from "./comprimir-foto";

// La compresión real con canvas se prueba en un navegador, en e2e/comprimir-foto.spec.ts.
// Acá se prueban los cálculos, con un codificador falso cuyo peso depende de medidas y calidad.
function codificadorFalso(bytesPorPixel: number) {
  return vi.fn<CodificarJpg>(async (ancho, alto, calidad) => {
    const bytes = Math.round(ancho * alto * bytesPorPixel * calidad);
    return new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
  });
}

describe("medidasReducidas", () => {
  it("achica una foto horizontal de celular a 1600 px de ancho, sin deformarla", () => {
    expect(medidasReducidas(4032, 3024, 1600)).toEqual({ ancho: 1600, alto: 1200 });
  });

  it("achica una foto vertical según su alto", () => {
    expect(medidasReducidas(3024, 4032, 1600)).toEqual({ ancho: 1200, alto: 1600 });
  });

  it("no agranda una foto que ya es chica", () => {
    expect(medidasReducidas(800, 600, 1600)).toEqual({ ancho: 800, alto: 600 });
  });

  it("nunca deja un lado en 0", () => {
    expect(medidasReducidas(10000, 1, 1600)).toEqual({ ancho: 1600, alto: 1 });
  });
});

describe("buscarCompresion", () => {
  it("usa la mejor calidad si con ella ya entra en 500 KB", async () => {
    const codificar = codificadorFalso(0.2);

    const blob = await buscarCompresion(4032, 3024, codificar);

    expect(codificar).toHaveBeenCalledTimes(1);
    expect(codificar).toHaveBeenCalledWith(1600, 1200, CALIDADES_JPG[0]);
    expect(blob.size).toBeLessThanOrEqual(TAMANO_OBJETIVO_FOTO);
  });

  it("baja la calidad de a poco hasta que entra", async () => {
    // A 1600x1200, 0.4 bytes por píxel: con 0.85 y 0.75 pasa de 500 KB; con 0.65 entra.
    const codificar = codificadorFalso(0.4);

    const blob = await buscarCompresion(4032, 3024, codificar);

    expect(codificar.mock.calls.map(([, , calidad]) => calidad)).toEqual([0.85, 0.75, 0.65]);
    expect(blob.size).toBeLessThanOrEqual(TAMANO_OBJETIVO_FOTO);
  });

  it("si ni con la peor calidad entra, achica más la foto", async () => {
    const codificar = codificadorFalso(1.5);

    const blob = await buscarCompresion(4032, 3024, codificar);

    const ultimaLlamada = codificar.mock.calls.at(-1)!;
    expect(ultimaLlamada[0]).toBeLessThan(LADO_MAXIMO_FOTO);
    expect(blob.size).toBeLessThanOrEqual(TAMANO_OBJETIVO_FOTO);
  });

  it("no achica por debajo de 480 px aunque no entre: devuelve la versión más liviana", async () => {
    const codificar = codificadorFalso(100);

    const blob = await buscarCompresion(4032, 3024, codificar);

    const ladosProbados = codificar.mock.calls.map(([ancho, alto]) => Math.max(ancho, alto));
    expect(Math.min(...ladosProbados)).toBe(480);
    expect(codificar.mock.calls.at(-1)![2]).toBe(CALIDADES_JPG.at(-1));
    expect(blob.size).toBeGreaterThan(TAMANO_OBJETIVO_FOTO);
  });
});

describe("nombreJpg", () => {
  it.each([
    ["IMG_20261209_101500.heic", "IMG_20261209_101500.jpg"],
    ["bache.png", "bache.jpg"],
    ["foto.de.la.esquina.webp", "foto.de.la.esquina.jpg"],
    ["sin-extension", "sin-extension.jpg"],
    [".png", "foto.jpg"],
  ])("%s → %s", (nombre, esperado) => {
    expect(nombreJpg(nombre)).toBe(esperado);
  });
});

describe("comprimirFoto", () => {
  // Un JPG liviano también pasa por el canvas: así sale sin EXIF (ubicación GPS) y con 1600 px como máximo.
  // Sin navegador no hay createImageBitmap, así que se reemplaza para ver que se intenta leer la foto.
  it("no devuelve tal cual un JPG que ya pesa menos de 500 KB: lo vuelve a procesar", async () => {
    const leer = vi.fn(async () => {
      throw new Error("sin navegador");
    });
    vi.stubGlobal("createImageBitmap", leer);
    try {
      const archivo = new File([new Uint8Array(100 * 1024)], "bache.jpg", { type: "image/jpeg" });

      await expect(comprimirFoto(archivo)).rejects.toThrow("No se pudo leer la foto.");
      expect(leer).toHaveBeenCalledWith(archivo);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
