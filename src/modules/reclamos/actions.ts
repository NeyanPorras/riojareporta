"use server";

import { randomUUID } from "node:crypto";
import { requerirRol } from "@/shared/auth";
import { obtenerAlmacenamiento } from "@/shared/storage";
import { TIPOS_FOTO_PERMITIDOS } from "./rules";

type TipoFoto = (typeof TIPOS_FOTO_PERMITIDOS)[number];

// Extensión con la que se guarda cada tipo de foto. Los tipos son los de `validarFotos` (R1),
// que también son los que acepta el bucket (ver README, «Fotos en Supabase Storage»).
const EXTENSION_POR_TIPO: Record<TipoFoto, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function esTipoFoto(tipo: string): tipo is TipoFoto {
  return (TIPOS_FOTO_PERMITIDOS as readonly string[]).includes(tipo);
}

export type ResultadoUrlDeSubida = { ok: true; url: string; enlace: string } | { ok: false; mensaje: string };

/**
 * Entrega una URL temporal para que el navegador suba una foto directo al almacenamiento
 * (ver docs/arquitectura.md, "Fotos"). La foto se sube con un PUT a `url`, con el mismo
 * `Content-Type`, y después se ve en `enlace`, que es lo que recibe la acción que crea el reclamo.
 * Solo la puede pedir un vecino: sin sesión, `requerirRol` lo envía al ingreso.
 * El nombre del archivo lo arma el servidor con un UUID, así nadie puede reemplazar una foto ajena.
 * La ruta no lleva el id del usuario: el enlace es público y no tiene que decir quién hizo el reclamo.
 */
export async function pedirUrlDeSubidaDeFoto(tipo: string): Promise<ResultadoUrlDeSubida> {
  // Fuera del `try`: si no, el `catch` se tragaría la redirección al ingreso (docs/arquitectura.md, sección 5).
  await requerirRol("vecino");

  if (!esTipoFoto(tipo)) return { ok: false, mensaje: "La foto tiene que ser una imagen JPG, PNG o WebP." };

  const ruta = `reclamos/${randomUUID()}.${EXTENSION_POR_TIPO[tipo]}`;
  try {
    const { url, enlace } = await obtenerAlmacenamiento().crearUrlDeSubida({ ruta, tipo });
    return { ok: true, url, enlace };
  } catch (error) {
    console.error("No se pudo firmar la subida de una foto", error);
    return { ok: false, mensaje: "No se pudo preparar la subida de la foto. Probá de nuevo en unos minutos." };
  }
}
