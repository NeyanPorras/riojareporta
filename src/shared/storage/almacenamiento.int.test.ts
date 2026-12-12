// Prueba contra el bucket real de Supabase Storage (`npm run test:int`): sube una foto con la URL
// firmada y comprueba que se ve por su enlace y que se leen su tipo y su tamaño, y que el bucket
// rechaza otro tipo y las fotos grandes, cada una por su motivo.
// Necesita las variables `STORAGE_*` (ver README, «Fotos en Supabase Storage»). Sin ellas, se saltea:
// GitHub Actions no tiene las claves del bucket.
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterAll, describe, expect, it } from "vitest";
import { crearAlmacenamiento, leerConfiguracion } from "./almacenamiento";

const configurado = Boolean(process.env.STORAGE_ACCESS_KEY_ID);

// PNG de 1 x 1 píxel.
const FOTO_DE_PRUEBA = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
// Un byte más que el límite del bucket (5 MB).
const FOTO_GRANDE = Buffer.alloc(5 * 1024 * 1024 + 1);

describe.skipIf(!configurado)("subida a Supabase Storage", () => {
  const config = configurado ? leerConfiguracion(process.env) : undefined!;
  const almacenamiento = configurado ? crearAlmacenamiento(config) : undefined!;
  const rutas: string[] = [];

  function nuevaRuta(extension: string) {
    const ruta = `pruebas/${randomUUID()}.${extension}`;
    rutas.push(ruta);
    return ruta;
  }

  function subir(url: string, tipo: string, contenido: Buffer) {
    return fetch(url, { method: "PUT", headers: { "Content-Type": tipo }, body: new Uint8Array(contenido) });
  }

  // Por qué el bucket rechazó una subida: el código de error que Supabase devuelve en el XML, como
  // `<Error><Code>EntityTooLarge</Code>...</Error>`. Mirar solo que la respuesta no sea exitosa no
  // alcanza: con una clave mal copiada, Supabase rechaza todo, y esos tests pasarían igual (#141).
  async function motivoDelRechazo(respuesta: Response) {
    const xml = await respuesta.text();
    expect(respuesta.ok, "el bucket aceptó la subida").toBe(false);
    // Si no viene el código, devuelve la respuesta entera, para que el test muestre qué llegó.
    return xml.match(/<Code>([^<]*)<\/Code>/)?.[1] ?? xml;
  }

  afterAll(async () => {
    const cliente = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      forcePathStyle: true,
    });
    await Promise.all(rutas.map((ruta) => cliente.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: ruta }))));
  });

  it("una foto de prueba se sube con la URL y queda accesible por su enlace", async () => {
    const { url, enlace } = await almacenamiento.crearUrlDeSubida({ ruta: nuevaRuta("png"), tipo: "image/png" });

    const subida = await subir(url, "image/png", FOTO_DE_PRUEBA);
    expect(subida.ok, await subida.text()).toBe(true);

    const descarga = await fetch(enlace);
    expect(descarga.status).toBe(200);
    expect(Buffer.from(await descarga.arrayBuffer())).toEqual(FOTO_DE_PRUEBA);
  });

  it("borra una foto subida, y borrar una que ya no está no es un error", async () => {
    const ruta = nuevaRuta("png");
    const { url } = await almacenamiento.crearUrlDeSubida({ ruta, tipo: "image/png" });
    expect((await subir(url, "image/png", FOTO_DE_PRUEBA)).ok).toBe(true);

    await almacenamiento.borrarFoto(ruta);

    expect(await almacenamiento.leerFoto(ruta)).toBeNull();
    await expect(almacenamiento.borrarFoto(ruta)).resolves.toBeUndefined();
  });

  it("lee el tipo y el tamaño de una foto subida, y null si la ruta no tiene ninguna", async () => {
    const ruta = nuevaRuta("png");
    const { url } = await almacenamiento.crearUrlDeSubida({ ruta, tipo: "image/png" });
    expect((await subir(url, "image/png", FOTO_DE_PRUEBA)).ok).toBe(true);

    expect(await almacenamiento.leerFoto(ruta)).toEqual({ type: "image/png", size: FOTO_DE_PRUEBA.length });
    expect(await almacenamiento.leerFoto(`pruebas/${randomUUID()}.png`)).toBeNull();
  });

  it("no deja subir otro tipo con una URL firmada para PNG", async () => {
    const { url } = await almacenamiento.crearUrlDeSubida({ ruta: nuevaRuta("png"), tipo: "image/png" });

    // La firma incluye el tipo: con otro, no coincide. Si el tipo no fuera en la firma, el bucket
    // igual la rechazaría, pero por el tipo (`InvalidMimeType`), y este test fallaría.
    expect(await motivoDelRechazo(await subir(url, "text/html", FOTO_DE_PRUEBA))).toBe("SignatureDoesNotMatch");
  });

  it("el bucket rechaza los tipos que no son JPG, PNG o WebP", async () => {
    const { url } = await almacenamiento.crearUrlDeSubida({ ruta: nuevaRuta("gif"), tipo: "image/gif" });

    expect(await motivoDelRechazo(await subir(url, "image/gif", FOTO_DE_PRUEBA))).toBe("InvalidMimeType");
  });

  it("el bucket rechaza las fotos de más de 5 MB", async () => {
    const { url } = await almacenamiento.crearUrlDeSubida({ ruta: nuevaRuta("jpg"), tipo: "image/jpeg" });

    expect(await motivoDelRechazo(await subir(url, "image/jpeg", FOTO_GRANDE))).toBe("EntityTooLarge");
  });
});
