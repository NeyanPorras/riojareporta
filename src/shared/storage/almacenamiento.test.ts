import { describe, expect, it } from "vitest";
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
