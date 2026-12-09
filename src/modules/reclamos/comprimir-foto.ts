// Compresión de las fotos en el navegador, antes de subirlas (R3).
// Una foto de celular pesa varios MB: achicarla acá ahorra datos móviles al vecino,
// acelera la subida y cuida el espacio del plan gratuito de almacenamiento (docs/arquitectura.md).

/** Peso máximo de una foto después de comprimirla, en bytes (500 KB). */
export const TAMANO_OBJETIVO_FOTO = 500 * 1024;

/** Lado más largo de la foto comprimida, en píxeles. Alcanza para ver bien un bache o un poste. */
export const LADO_MAXIMO_FOTO = 1600;

/** Calidades JPG que se prueban, de mejor a peor, hasta que la foto entra en el peso objetivo. */
export const CALIDADES_JPG = [0.85, 0.75, 0.65, 0.55];

/** Si ni con la peor calidad entra, se achica la foto a este porcentaje y se vuelve a probar. */
export const REDUCCION = 0.75;

/** Debajo de este lado no se achica más: la foto dejaría de servir. */
export const LADO_MINIMO = 480;

/** Convierte la imagen a JPG con esas medidas y esa calidad. */
export type CodificarJpg = (ancho: number, alto: number, calidad: number) => Promise<Blob>;

/**
 * Medidas de la foto con su lado más largo limitado a `ladoMaximo`, sin deformarla.
 * Si ya es más chica, queda igual: nunca se agranda.
 */
export function medidasReducidas(
  ancho: number,
  alto: number,
  ladoMaximo: number,
): { ancho: number; alto: number } {
  const escala = Math.min(1, ladoMaximo / Math.max(ancho, alto));
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  };
}

/**
 * Busca la mejor versión de la foto que pese hasta `TAMANO_OBJETIVO_FOTO`: primero la achica a
 * `LADO_MAXIMO_FOTO`, después baja la calidad y, si no alcanza, la sigue achicando.
 * Separada del canvas para poder probarla sin navegador.
 */
export async function buscarCompresion(
  ancho: number,
  alto: number,
  codificar: CodificarJpg,
): Promise<Blob> {
  let medidas = medidasReducidas(ancho, alto, LADO_MAXIMO_FOTO);
  for (;;) {
    let resultado: Blob | undefined;
    for (const calidad of CALIDADES_JPG) {
      resultado = await codificar(medidas.ancho, medidas.alto, calidad);
      if (resultado.size <= TAMANO_OBJETIVO_FOTO) return resultado;
    }
    const lado = Math.max(medidas.ancho, medidas.alto);
    // Caso extremo: ni chica entra. Se devuelve la versión más liviana que se logró.
    if (lado <= LADO_MINIMO) return resultado!;
    medidas = medidasReducidas(medidas.ancho, medidas.alto, Math.max(LADO_MINIMO, Math.round(lado * REDUCCION)));
  }
}

/** Cambia la extensión del nombre por `.jpg`, que es el formato de la foto comprimida. */
export function nombreJpg(nombre: string): string {
  const sinExtension = nombre.replace(/\.[^./\\]*$/, "");
  return `${sinExtension || "foto"}.jpg`;
}

/** Dibuja la imagen en un canvas con esas medidas y la convierte a JPG. */
export function codificarEnCanvas(
  imagen: ImageBitmap,
  ancho: number,
  alto: number,
  calidad: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const contexto = canvas.getContext("2d");
  if (!contexto) return Promise.reject(new Error("El navegador no pudo procesar la foto."));
  // JPG no tiene transparencia: un PNG transparente quedaría negro, así que se pone fondo blanco.
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, ancho, alto);
  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  return new Promise((resolver, rechazar) => {
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error("El navegador no pudo procesar la foto."))),
      "image/jpeg",
      calidad,
    );
  });
}

/**
 * Comprime una foto elegida por el vecino para que pese hasta 500 KB. Devuelve un JPG
 * con el lado más largo de hasta 1600 px, respetando la orientación con que se sacó.
 * Toda foto pasa por el canvas, aunque ya sea un JPG liviano: así siempre se limita a 1600 px
 * y sale sin metadatos EXIF (ubicación GPS, fecha, modelo del teléfono), porque las fotos de
 * los reclamos son públicas. Se usa en el paso 2 del nuevo reclamo (R6).
 */
export async function comprimirFoto(archivo: File): Promise<File> {
  let imagen: ImageBitmap;
  try {
    // Por defecto respeta la orientación EXIF: una foto sacada con el celular vertical no queda acostada.
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error("No se pudo leer la foto. Probá con una imagen JPG, PNG o WebP.");
  }

  try {
    const blob = await buscarCompresion(imagen.width, imagen.height, (ancho, alto, calidad) =>
      codificarEnCanvas(imagen, ancho, alto, calidad),
    );
    return new File([blob], nombreJpg(archivo.name), { type: "image/jpeg", lastModified: Date.now() });
  } finally {
    imagen.close();
  }
}
