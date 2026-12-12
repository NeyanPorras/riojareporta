import { DeleteObjectCommand, HeadObjectCommand, NotFound, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Subida de fotos a Supabase Storage por su protocolo compatible con S3 (ver docs/arquitectura.md, "Fotos").
// Usar S3 permite cambiar de servicio cambiando solo las variables de entorno, no el código.

/** Tiempo que tiene el navegador para subir la foto con la URL firmada. */
export const MINUTOS_PARA_SUBIR = 5;

export type ConfiguracionAlmacenamiento = {
  /** Endpoint S3 del proyecto, por ejemplo `https://<proyecto>.storage.supabase.co/storage/v1/s3`. */
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Dirección pública del bucket, sin barra final: el enlace de una foto es `<urlPublica>/<ruta>`. */
  urlPublica: string;
};

export type UrlDeSubida = {
  /** URL temporal para subir la foto con un PUT, enviando el mismo `Content-Type` con el que se firmó. */
  url: string;
  /** Enlace público con el que se ve la foto una vez subida. */
  enlace: string;
};

/** Lo que el almacenamiento sabe de una foto ya subida: su tipo y su tamaño en bytes. */
export type FotoGuardada = { type: string; size: number };

type Variables = { [nombre: string]: string | undefined };

function variable(variables: Variables, nombre: string): string {
  const valor = variables[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre} para subir fotos (ver README, «Fotos en Supabase Storage»).`);
  }
  return valor;
}

/** Lee la configuración de las variables de entorno `STORAGE_*`. */
export function leerConfiguracion(variables: Variables): ConfiguracionAlmacenamiento {
  return {
    endpoint: variable(variables, "STORAGE_ENDPOINT"),
    region: variable(variables, "STORAGE_REGION"),
    accessKeyId: variable(variables, "STORAGE_ACCESS_KEY_ID"),
    secretAccessKey: variable(variables, "STORAGE_SECRET_ACCESS_KEY"),
    bucket: variable(variables, "STORAGE_BUCKET"),
    urlPublica: variable(variables, "STORAGE_PUBLIC_URL").replace(/\/+$/, ""),
  };
}

export function crearAlmacenamiento(config: ConfiguracionAlmacenamiento) {
  const cliente = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    // Supabase espera el bucket en la ruta (`/s3/<bucket>/...`), no como subdominio.
    forcePathStyle: true,
  });

  const enlaceDeRuta = (ruta: string) => `${config.urlPublica}/${ruta}`;

  return {
    /** Enlace público con el que se ve la foto guardada en `ruta`. */
    enlaceDeRuta,

    /**
     * Firma una URL para subir una foto a `ruta`. El tipo queda dentro de la firma: si el navegador
     * manda otro `Content-Type`, el almacenamiento rechaza la subida. El tamaño máximo y los tipos
     * aceptados los limita además el propio bucket (ver README, «Fotos en Supabase Storage»).
     */
    async crearUrlDeSubida({ ruta, tipo }: { ruta: string; tipo: string }): Promise<UrlDeSubida> {
      const comando = new PutObjectCommand({ Bucket: config.bucket, Key: ruta, ContentType: tipo });
      const url = await getSignedUrl(cliente, comando, {
        expiresIn: MINUTOS_PARA_SUBIR * 60,
        // Por defecto el SDK no firma el tipo; sin esto, la misma URL serviría para subir cualquier archivo.
        signableHeaders: new Set(["content-type"]),
      });
      return { url, enlace: enlaceDeRuta(ruta) };
    },

    /**
     * Devuelve la ruta de una foto a partir de su enlace público, o `null` si el enlace no es
     * de este bucket. Sirve para no aceptar enlaces de otros sitios.
     */
    rutaDeEnlace(enlace: string): string | null {
      const inicio = `${config.urlPublica}/`;
      return enlace.startsWith(inicio) && enlace.length > inicio.length ? enlace.slice(inicio.length) : null;
    },

    /**
     * Lee el tipo y el tamaño reales de la foto guardada en `ruta`, los que registró el almacenamiento
     * al subirla, sin descargarla. Devuelve `null` si no hay ninguna foto en esa ruta.
     */
    async leerFoto(ruta: string): Promise<FotoGuardada | null> {
      try {
        const datos = await cliente.send(new HeadObjectCommand({ Bucket: config.bucket, Key: ruta }));
        return { type: datos.ContentType ?? "", size: datos.ContentLength ?? 0 };
      } catch (error) {
        if (error instanceof NotFound) return null;
        throw error;
      }
    },

    /**
     * Borra la foto guardada en `ruta`. Si ya no estaba, no es un error: S3 responde igual. Lo usa la
     * limpieza de las fotos que no quedaron en ningún reclamo (#140).
     */
    async borrarFoto(ruta: string): Promise<void> {
      await cliente.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: ruta }));
    },
  };
}

export type Almacenamiento = ReturnType<typeof crearAlmacenamiento>;
