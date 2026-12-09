"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { auth } from "@/shared/auth";
import { obtenerAlmacenamiento } from "@/shared/storage";

// Tipos de foto que se pueden subir y la extensión con la que se guardan. Coinciden con los
// que acepta el bucket (ver README, «Fotos en Supabase Storage»).
const EXTENSION_POR_TIPO: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ResultadoUrlDeSubida = { ok: true; url: string; enlace: string } | { ok: false; mensaje: string };

/**
 * Entrega una URL temporal para que el navegador suba una foto directo al almacenamiento
 * (ver docs/arquitectura.md, "Fotos"). La foto se sube con un PUT a `url`, con el mismo
 * `Content-Type`, y después se ve en `enlace`, que es lo que recibe la acción que crea el reclamo.
 * Solo la puede pedir alguien con sesión. El nombre del archivo lo arma el servidor, dentro de la
 * carpeta del usuario, así nadie puede reemplazar la foto de otro.
 */
export async function pedirUrlDeSubidaDeFoto(tipo: string): Promise<ResultadoUrlDeSubida> {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) return { ok: false, mensaje: "Tenés que entrar para subir fotos." };

  const extension = Object.hasOwn(EXTENSION_POR_TIPO, tipo) ? EXTENSION_POR_TIPO[tipo] : undefined;
  if (!extension) return { ok: false, mensaje: "La foto tiene que ser una imagen JPG, PNG o WebP." };

  const ruta = `reclamos/${sesion.user.id}/${randomUUID()}.${extension}`;
  try {
    const { url, enlace } = await obtenerAlmacenamiento().crearUrlDeSubida({ ruta, tipo });
    return { ok: true, url, enlace };
  } catch (error) {
    console.error("No se pudo firmar la subida de una foto", error);
    return { ok: false, mensaje: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos." };
  }
}
