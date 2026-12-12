import { DeleteObjectCommand, HeadObjectCommand, NotFound, S3Client } from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearAlmacenamiento, leerConfiguracion, MINUTOS_PARA_SUBIR } from "./almacenamiento";

// Firmar una URL es un cálculo local: estos tests no se conectan a Supabase.
const config = {
  endpoint: "https://proyecto.storage.supabase.co/storage/v1/s3",
  region: "us-east-1",
  accessKeyId: "clave-de-prueba",
  secretAccessKey: "secreto-de-prueba",
  bucket: "fotos",
  urlPublica: "https://proyecto.supabase.co/storage/v1/object/public/fotos",
};

describe("crearUrlDeSubida", () => {
  it("firma una subida PUT al bucket y la ruta indicados", async () => {
    const { url } = await crearAlmacenamiento(config).crearUrlDeSubida({
      ruta: "reclamos/u1/foto.jpg",
      tipo: "image/jpeg",
    });
    const firmada = new URL(url);

    expect(firmada.origin).toBe("https://proyecto.storage.supabase.co");
    expect(firmada.pathname).toBe("/storage/v1/s3/fotos/reclamos/u1/foto.jpg");
    expect(firmada.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });

  it(`vence a los ${MINUTOS_PARA_SUBIR} minutos`, async () => {
    const { url } = await crearAlmacenamiento(config).crearUrlDeSubida({
      ruta: "reclamos/u1/foto.jpg",
      tipo: "image/jpeg",
    });

    expect(new URL(url).searchParams.get("X-Amz-Expires")).toBe(String(MINUTOS_PARA_SUBIR * 60));
  });

  it("incluye el tipo de la foto en la firma, así no se puede subir otro tipo con la misma URL", async () => {
    const { url } = await crearAlmacenamiento(config).crearUrlDeSubida({
      ruta: "reclamos/u1/foto.png",
      tipo: "image/png",
    });

    expect(new URL(url).searchParams.get("X-Amz-SignedHeaders")?.split(";")).toContain("content-type");
  });

  it("devuelve el enlace público con el que se va a ver la foto", async () => {
    const { enlace } = await crearAlmacenamiento(config).crearUrlDeSubida({
      ruta: "reclamos/u1/foto.jpg",
      tipo: "image/jpeg",
    });

    expect(enlace).toBe("https://proyecto.supabase.co/storage/v1/object/public/fotos/reclamos/u1/foto.jpg");
  });
});

describe("leerConfiguracion", () => {
  const variables = {
    STORAGE_ENDPOINT: config.endpoint,
    STORAGE_REGION: config.region,
    STORAGE_ACCESS_KEY_ID: config.accessKeyId,
    STORAGE_SECRET_ACCESS_KEY: config.secretAccessKey,
    STORAGE_BUCKET: config.bucket,
    STORAGE_PUBLIC_URL: `${config.urlPublica}/`,
  };

  it("toma la configuración de las variables de entorno, sin la barra final del enlace público", () => {
    expect(leerConfiguracion(variables)).toEqual(config);
  });

  it("avisa qué variable falta", () => {
    expect(() => leerConfiguracion({ ...variables, STORAGE_BUCKET: "" })).toThrow(
      "Falta la variable STORAGE_BUCKET para subir fotos (ver README, «Fotos en Supabase Storage»).",
    );
  });
});

describe("rutaDeEnlace", () => {
  const { rutaDeEnlace } = crearAlmacenamiento(config);

  it("devuelve la ruta de un enlace de este bucket", () => {
    expect(rutaDeEnlace(`${config.urlPublica}/reclamos/foto.jpg`)).toBe("reclamos/foto.jpg");
  });

  it.each([
    ["de otro sitio", "https://otro-sitio.com/reclamos/foto.jpg"],
    ["de otro bucket del mismo proyecto", "https://proyecto.supabase.co/storage/v1/object/public/otro/reclamos/foto.jpg"],
    ["que empieza igual pero sigue de otra forma", `${config.urlPublica}-copia/reclamos/foto.jpg`],
    ["sin ruta", `${config.urlPublica}/`],
  ])("no acepta un enlace %s", (_, enlace) => {
    expect(rutaDeEnlace(enlace)).toBeNull();
  });
});

describe("leerFoto", () => {
  // Se reemplaza el pedido al almacenamiento: el test revisa qué se le pide y cómo se lee la respuesta.
  // Contra el bucket real lo prueba `almacenamiento.int.test.ts`.
  const enviar = vi.spyOn(S3Client.prototype, "send");
  afterEach(() => enviar.mockReset());

  it("pide los datos de la foto sin descargarla y devuelve su tipo y su tamaño", async () => {
    enviar.mockResolvedValue({ ContentType: "image/jpeg", ContentLength: 123_456 } as never);

    expect(await crearAlmacenamiento(config).leerFoto("reclamos/foto.jpg")).toEqual({ type: "image/jpeg", size: 123_456 });
    const [comando] = enviar.mock.calls[0];
    expect(comando).toBeInstanceOf(HeadObjectCommand);
    expect(comando.input).toEqual({ Bucket: "fotos", Key: "reclamos/foto.jpg" });
  });

  it("si no hay ninguna foto en esa ruta, devuelve null", async () => {
    enviar.mockRejectedValue(new NotFound({ message: "Not Found", $metadata: {} }) as never);

    expect(await crearAlmacenamiento(config).leerFoto("reclamos/no-existe.jpg")).toBeNull();
  });

  it("si el almacenamiento falla por otro motivo, lanza el error", async () => {
    enviar.mockRejectedValue(new Error("sin conexión") as never);

    await expect(crearAlmacenamiento(config).leerFoto("reclamos/foto.jpg")).rejects.toThrow("sin conexión");
  });
});

describe("enlaceDeRuta", () => {
  it("arma el enlace público de una foto a partir de su ruta, el mismo que entrega la URL de subida", async () => {
    const almacenamiento = crearAlmacenamiento(config);
    const { enlace } = await almacenamiento.crearUrlDeSubida({ ruta: "reclamos/foto.jpg", tipo: "image/jpeg" });

    expect(almacenamiento.enlaceDeRuta("reclamos/foto.jpg")).toBe(enlace);
    expect(almacenamiento.rutaDeEnlace(almacenamiento.enlaceDeRuta("reclamos/foto.jpg"))).toBe("reclamos/foto.jpg");
  });
});

describe("borrarFoto", () => {
  // Como en `leerFoto`, se reemplaza el pedido al almacenamiento. Contra el bucket real lo prueba
  // `almacenamiento.int.test.ts`.
  const enviar = vi.spyOn(S3Client.prototype, "send");
  afterEach(() => enviar.mockReset());

  it("le pide al almacenamiento borrar la foto de esa ruta", async () => {
    enviar.mockResolvedValue({} as never);

    await crearAlmacenamiento(config).borrarFoto("reclamos/foto.jpg");

    const [comando] = enviar.mock.calls[0];
    expect(comando).toBeInstanceOf(DeleteObjectCommand);
    expect(comando.input).toEqual({ Bucket: "fotos", Key: "reclamos/foto.jpg" });
  });

  it("si el almacenamiento falla, lanza el error", async () => {
    enviar.mockRejectedValue(new Error("sin conexión") as never);

    await expect(crearAlmacenamiento(config).borrarFoto("reclamos/foto.jpg")).rejects.toThrow("sin conexión");
  });
});
