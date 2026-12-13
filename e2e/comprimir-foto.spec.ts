import { expect, test, type Page } from "@playwright/test";
import { sesionParaSubirFotos } from "./sesiones";

// Prueba la compresión de fotos (R3) en un navegador de verdad, porque necesita canvas, a través
// de la pantalla que la usa: el paso 2 del nuevo reclamo (R6). Cada foto se elige con "Elegir de
// la galería", y el test mira lo que la pantalla sube al almacenamiento (#125).

// Sube fotos: cada test usa una de las vecinas que suben fotos, no la vecina que comparten todos,
// así no gasta su cupo de 50 fotos por día (#188).
test.use({ storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)) });

/** Una foto que la pantalla subió: su tipo y sus bytes, tal como salieron del navegador. */
type Subida = { tipo: string; bytes: Buffer };

// Intercepta las subidas a las URLs firmadas (las reconoce por la firma) y guarda lo que se subió,
// así el test no sube nada al almacenamiento.
async function capturarSubidas(page: Page): Promise<Subida[]> {
  const subidas: Subida[] = [];
  await page.route(/X-Amz-Signature=/, async (ruta) => {
    const pedido = ruta.request();
    if (pedido.method() !== "PUT") return ruta.fallback();
    subidas.push({ tipo: pedido.headers()["content-type"], bytes: pedido.postDataBuffer() ?? Buffer.alloc(0) });
    await ruta.fulfill({ status: 200, body: "" });
  });
  return subidas;
}

async function irAlPasoDeFotos(page: Page) {
  await page.goto("/reclamos/nuevo");
  await page.getByRole("button", { name: "Bache" }).click();
  await expect(page.getByText("Paso 2 de 5")).toBeVisible();
}

// Elige una foto con "Elegir de la galería" y espera a que la pantalla la suba.
async function elegirFoto(page: Page, archivo: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByLabel("Elegir de la galería").setInputFiles(archivo);
  await expect(page.getByText("1 de 3 fotos")).toBeVisible({ timeout: 30_000 });
}

// Las medidas de una imagen y si tiene un segmento EXIF (APP1 con "Exif") antes de los datos de la
// imagen. Se calcula en el navegador, que sabe leer la imagen.
function analizar(page: Page, bytes: Buffer) {
  return page.evaluate(async (base64) => {
    const datos = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0));
    const imagen = await createImageBitmap(new Blob([datos]));
    let exif = false;
    let i = 2;
    while (i + 4 <= datos.length && datos[i] === 0xff) {
      const marcador = datos[i + 1];
      if (marcador === 0xda) break; // SOS: empiezan los datos de la imagen
      const largo = (datos[i + 2] << 8) | datos[i + 3];
      if (marcador === 0xe1 && String.fromCharCode(...datos.subarray(i + 4, i + 8)) === "Exif") exif = true;
      i += 2 + largo;
    }
    return { ancho: imagen.width, alto: imagen.height, exif };
  }, bytes.toString("base64"));
}

// Genera en el navegador una foto como la de un celular: 4032x3024, JPG de calidad alta, con
// formas, degradés y ruido para que pese varios MB, como una foto real. Usa números
// pseudoaleatorios con semilla fija, así el test da siempre lo mismo.
async function fotoDeCelular(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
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
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let texto = "";
    for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(texto);
  });
  return Buffer.from(base64, "base64");
}

// Genera en el navegador un JPG liviano de 4000x3000 con un bloque EXIF que guarda la marca del
// teléfono y una ubicación GPS, como el de una foto de celular.
async function jpgLivianoConExif(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(4000, 3000);
    const contexto = canvas.getContext("2d")!;
    contexto.fillStyle = "#7a7a7a";
    contexto.fillRect(0, 0, 4000, 3000);
    const jpg = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.5 })).arrayBuffer());

    // TIFF big-endian con un IFD de dos entradas: Make (0x010F) y un puntero al IFD de GPS (0x8825),
    // y un IFD de GPS con la latitud sur (0x0001 = "S"). Alcanza para que la foto tenga EXIF real.
    const marca = "RiojaPhone\0";
    const tiff: number[] = [];
    const u16 = (n: number) => tiff.push((n >> 8) & 0xff, n & 0xff);
    const u32 = (n: number) => tiff.push((n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
    const offsetMarca = 8 + 2 + 2 * 12 + 4;
    const offsetGps = offsetMarca + marca.length;
    tiff.push(0x4d, 0x4d); u16(42); u32(8);
    u16(2);
    u16(0x010f); u16(2); u32(marca.length); u32(offsetMarca);
    u16(0x8825); u16(4); u32(1); u32(offsetGps);
    u32(0);
    for (const letra of marca) tiff.push(letra.charCodeAt(0));
    u16(1);
    u16(0x0001); u16(2); u32(2); tiff.push(0x53, 0, 0, 0);
    u32(0);

    const cuerpo = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]; // "Exif\0\0"
    const largo = cuerpo.length + 2;
    const app1 = [0xff, 0xe1, (largo >> 8) & 0xff, largo & 0xff, ...cuerpo];
    const conExif = new Uint8Array(jpg.length + app1.length);
    conExif.set(jpg.subarray(0, 2)); // SOI
    conExif.set(app1, 2);
    conExif.set(jpg.subarray(2), 2 + app1.length);
    let texto = "";
    for (let i = 0; i < conExif.length; i += 0x8000) texto += String.fromCharCode(...conExif.subarray(i, i + 0x8000));
    return btoa(texto);
  });
  return Buffer.from(base64, "base64");
}

// Genera en el navegador un PNG grande de 3000x2000 con franjas de colores, como una captura de pantalla.
async function pngGrande(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(3000, 2000);
    const contexto = canvas.getContext("2d")!;
    for (let i = 0; i < 3000; i += 10) {
      contexto.fillStyle = `hsl(${i % 360} 70% 50%)`;
      contexto.fillRect(i, 0, 10, 2000);
    }
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
    let texto = "";
    for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(texto);
  });
  return Buffer.from(base64, "base64");
}

test.describe("la compresión de fotos, desde el paso 2 del nuevo reclamo", () => {
  test("una foto de celular se sube por debajo de 500 KB, sin deformarse", async ({ page }) => {
    test.setTimeout(60_000);
    const subidas = await capturarSubidas(page);
    await irAlPasoDeFotos(page);
    const original = await fotoDeCelular(page);

    await elegirFoto(page, { name: "IMG_20261209_101500.jpg", mimeType: "image/jpeg", buffer: original });

    expect(original.length).toBeGreaterThan(2 * 1024 * 1024);
    expect(subidas).toHaveLength(1);
    const [subida] = subidas;
    expect(subida.tipo).toBe("image/jpeg");
    expect(subida.bytes.length).toBeLessThanOrEqual(500 * 1024);
    const { ancho, alto } = await analizar(page, subida.bytes);
    expect(Math.max(ancho, alto)).toBeLessThanOrEqual(1600);
    // Sin deformar: mantiene la proporción 4:3 de la original.
    expect(ancho / alto).toBeCloseTo(4 / 3, 2);
  });

  test("un JPG liviano también pasa por el canvas: se sube sin EXIF y con 1600 px como máximo", async ({ page }) => {
    const subidas = await capturarSubidas(page);
    await irAlPasoDeFotos(page);
    const original = await jpgLivianoConExif(page);

    await elegirFoto(page, { name: "IMG_20261209_183000.jpg", mimeType: "image/jpeg", buffer: original });

    // La foto de partida es un JPG liviano con EXIF: antes se subía tal cual, con la ubicación.
    expect(original.length).toBeLessThanOrEqual(500 * 1024);
    expect((await analizar(page, original)).exif).toBe(true);
    expect(subidas).toHaveLength(1);
    const subida = await analizar(page, subidas[0].bytes);
    expect(subida.exif).toBe(false);
    expect(Math.max(subida.ancho, subida.alto)).toBeLessThanOrEqual(1600);
  });

  test("un PNG grande se sube como un JPG liviano", async ({ page }) => {
    const subidas = await capturarSubidas(page);
    await irAlPasoDeFotos(page);
    const original = await pngGrande(page);

    await elegirFoto(page, { name: "captura.png", mimeType: "image/png", buffer: original });

    expect(subidas).toHaveLength(1);
    expect(subidas[0].tipo).toBe("image/jpeg");
    expect(subidas[0].bytes.length).toBeLessThanOrEqual(500 * 1024);
  });

  test("un archivo que no es una imagen avisa y no se sube", async ({ page }) => {
    const subidas = await capturarSubidas(page);
    await irAlPasoDeFotos(page);

    await page
      .getByLabel("Elegir de la galería")
      .setInputFiles({ name: "factura.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(600 * 1024) });

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP.",
    );
    expect(subidas).toEqual([]);
    await expect(page.getByText("0 de 3 fotos")).toBeVisible();
  });
});
