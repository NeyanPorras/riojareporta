import { expect, test, type Page } from "@playwright/test";
import * as compresion from "@/modules/reclamos/comprimir-foto";

// Prueba la compresión de fotos (R3) en un navegador de verdad, porque necesita canvas.
// Todavía no hay pantalla que la use (llega con R6), así que se carga el código del módulo
// en una página en blanco y se llama desde ahí.
async function cargarCompresion(page: Page) {
  await page.goto("about:blank");
  await page.addScriptTag({
    content: `
      const TAMANO_OBJETIVO_FOTO = ${compresion.TAMANO_OBJETIVO_FOTO};
      const LADO_MAXIMO_FOTO = ${compresion.LADO_MAXIMO_FOTO};
      const CALIDADES_JPG = ${JSON.stringify(compresion.CALIDADES_JPG)};
      const REDUCCION = ${compresion.REDUCCION};
      const LADO_MINIMO = ${compresion.LADO_MINIMO};
      ${compresion.medidasReducidas}
      ${compresion.buscarCompresion}
      ${compresion.nombreJpg}
      ${compresion.codificarEnCanvas}
      window.comprimirFoto = ${compresion.comprimirFoto};
    `,
  });
}

// Genera en el navegador una foto como la de un celular: 4032x3024, JPG de calidad alta,
// con formas, degradés y ruido para que pese varios MB, como una foto real.
// Usa números pseudoaleatorios con semilla fija, así el test da siempre lo mismo.
async function fotoDeCelular(page: Page) {
  return page.evaluateHandle(async () => {
    let semilla = 20261209;
    const azar = () => {
      semilla = (semilla * 1664525 + 1013904223) % 4294967296;
      return semilla / 4294967296;
    };
    const ancho = 4032;
    const alto = 3024;
    const canvas = new OffscreenCanvas(ancho, alto);
    const contexto = canvas.getContext("2d")!;
    const cielo = contexto.createLinearGradient(0, 0, 0, alto);
    cielo.addColorStop(0, "#8ab4d8");
    cielo.addColorStop(1, "#6b6158");
    contexto.fillStyle = cielo;
    contexto.fillRect(0, 0, ancho, alto);
    for (let i = 0; i < 600; i++) {
      const x = azar() * ancho;
      const y = azar() * alto;
      const radio = 20 + azar() * 300;
      const mancha = contexto.createRadialGradient(x, y, 0, x, y, radio);
      mancha.addColorStop(0, `hsl(${azar() * 360} 40% ${30 + azar() * 40}%)`);
      mancha.addColorStop(1, "transparent");
      contexto.fillStyle = mancha;
      contexto.fillRect(x - radio, y - radio, radio * 2, radio * 2);
    }
    const pixeles = contexto.getImageData(0, 0, ancho, alto);
    for (let i = 0; i < pixeles.data.length; i += 4) {
      const ruido = (azar() - 0.5) * 40;
      pixeles.data[i] += ruido;
      pixeles.data[i + 1] += ruido;
      pixeles.data[i + 2] += ruido;
    }
    contexto.putImageData(pixeles, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 });
    return new File([blob], "IMG_20261209_101500.jpg", { type: "image/jpeg" });
  });
}

test.describe("comprimirFoto", () => {
  test("una foto de celular queda por debajo de 500 KB", async ({ page }) => {
    test.setTimeout(60_000);
    await cargarCompresion(page);
    const foto = await fotoDeCelular(page);

    const resultado = await page.evaluate(async (original) => {
      const comprimir = (window as unknown as { comprimirFoto: (f: File) => Promise<File> }).comprimirFoto;
      const comprimida = await comprimir(original);
      const imagen = await createImageBitmap(comprimida);
      return {
        pesoOriginal: original.size,
        peso: comprimida.size,
        tipo: comprimida.type,
        nombre: comprimida.name,
        ancho: imagen.width,
        alto: imagen.height,
      };
    }, foto);

    expect(resultado.pesoOriginal).toBeGreaterThan(2 * 1024 * 1024);
    expect(resultado.peso).toBeLessThanOrEqual(500 * 1024);
    expect(resultado.tipo).toBe("image/jpeg");
    expect(resultado.nombre).toBe("IMG_20261209_101500.jpg");
    expect(Math.max(resultado.ancho, resultado.alto)).toBeLessThanOrEqual(1600);
    // Sin deformar: mantiene la proporción 4:3 de la original.
    expect(resultado.ancho / resultado.alto).toBeCloseTo(4 / 3, 2);
  });

  test("convierte un PNG grande en un JPG liviano", async ({ page }) => {
    await cargarCompresion(page);

    const resultado = await page.evaluate(async () => {
      const canvas = new OffscreenCanvas(3000, 2000);
      const contexto = canvas.getContext("2d")!;
      for (let i = 0; i < 3000; i += 10) {
        contexto.fillStyle = `hsl(${i % 360} 70% 50%)`;
        contexto.fillRect(i, 0, 10, 2000);
      }
      const png = await canvas.convertToBlob({ type: "image/png" });
      const comprimir = (window as unknown as { comprimirFoto: (f: File) => Promise<File> }).comprimirFoto;
      const comprimida = await comprimir(new File([png], "captura.png", { type: "image/png" }));
      return { peso: comprimida.size, tipo: comprimida.type, nombre: comprimida.name };
    });

    expect(resultado.peso).toBeLessThanOrEqual(500 * 1024);
    expect(resultado.tipo).toBe("image/jpeg");
    expect(resultado.nombre).toBe("captura.jpg");
  });

  test("avisa si el archivo no es una imagen", async ({ page }) => {
    await cargarCompresion(page);

    const error = await page.evaluate(async () => {
      const comprimir = (window as unknown as { comprimirFoto: (f: File) => Promise<File> }).comprimirFoto;
      const pdf = new File([new Uint8Array(600 * 1024)], "factura.pdf", { type: "application/pdf" });
      return comprimir(pdf).then(
        () => "",
        (e: Error) => e.message,
      );
    });

    expect(error).toBe("No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP.");
  });
});
