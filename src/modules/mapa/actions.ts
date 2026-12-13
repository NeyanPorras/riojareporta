"use server";

// Server Actions del módulo `mapa`. Cada una verifica el rol y valida los datos (docs/arquitectura.md,
// sección 3). `adherirAReclamo` aplica las reglas de `rules.ts` y escribe; `buscarReclamoCercano` solo lee.

import { revalidatePath } from "next/cache";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { adhesion } from "@/shared/db/schema";
import { obtenerReclamosCercanos } from "./cercanos";
import { obtenerSituacionDeAdhesion } from "./queries";
import { direccionDelDetalle, motivoParaNoAdherir, YA_ADHERISTE } from "./rules";
import { esquemaConsultaDeCercanos, esquemaIdDeReclamo, RECLAMO_INEXISTENTE, type ConsultaDeCercanos } from "./schema";

/** Lo que devuelve "Yo también" a la pantalla: si salió bien, o el mensaje que se le muestra al vecino. */
export type ResultadoAdhesion = { ok: true } | { ok: false; mensaje: string };

/**
 * "Yo también" (M6): el vecino con sesión adhiere a un reclamo, si `motivoParaNoAdherir` lo permite.
 * Solo los vecinos pueden adherir; a cualquier otro rol, `requerirRol` lo corta con `AccesoDenegado`.
 */
export async function adherirAReclamo(reclamoId: number): Promise<ResultadoAdhesion> {
  const vecino = await requerirRol("vecino");
  if (!esquemaIdDeReclamo.safeParse(reclamoId).success) return { ok: false, mensaje: RECLAMO_INEXISTENTE };

  const situacion = await obtenerSituacionDeAdhesion(reclamoId, vecino.id);
  if (!situacion) return { ok: false, mensaje: RECLAMO_INEXISTENTE };
  const motivo = motivoParaNoAdherir(situacion);
  if (motivo) return { ok: false, mensaje: motivo };

  // Si el vecino toca dos veces seguidas, los dos pedidos pueden pasar el control de arriba. La
  // base admite una sola adhesión por vecino y reclamo (`adhesion_reclamo_usuario_unico`): la
  // segunda no se guarda y se avisa igual que si ya hubiera adherido.
  const guardadas = await db
    .insert(adhesion)
    .values({ reclamoId, usuarioId: vecino.id })
    .onConflictDoNothing()
    .returning({ id: adhesion.id });
  if (guardadas.length === 0) return { ok: false, mensaje: YA_ADHERISTE };

  // El detalle (M5) muestra la cantidad de adhesiones.
  revalidatePath(direccionDelDetalle(reclamoId));
  return { ok: true };
}

/** El reclamo cercano que muestra el aviso (M9): su número, para abrir el detalle, y a cuántos metros está. */
export type ReclamoCercanoParaAvisar = { id: number; distancia: number };

/**
 * El reclamo más cercano de la misma categoría a 30 m o menos de la ubicación, para el aviso del
 * paso 3 del nuevo reclamo (M9), o `undefined` si no hay ninguno. Solo cuenta los que aceptan
 * adhesiones (`obtenerReclamosCercanos`), y no los del mismo vecino: no puede adherir a los suyos,
 * así que el aviso no le ofrece "Ver y adherir" a uno propio (#162). Con datos inválidos tampoco devuelve nada: el aviso es
 * una ayuda, y el vecino puede seguir con su reclamo.
 */
export async function buscarReclamoCercano(consulta: ConsultaDeCercanos): Promise<ReclamoCercanoParaAvisar | undefined> {
  const vecino = await requerirRol("vecino");
  const datos = esquemaConsultaDeCercanos.safeParse(consulta);
  if (!datos.success) return undefined;

  const { latitud, longitud } = datos.data.ubicacion;
  const [masCercano] = await obtenerReclamosCercanos({
    ubicacion: { x: longitud, y: latitud },
    categoriaId: datos.data.categoriaId,
    excluirUsuarioId: vecino.id,
  });
  return masCercano && { id: masCercano.id, distancia: masCercano.distancia };
}
