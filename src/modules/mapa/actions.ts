"use server";

// Server Actions del módulo `mapa`. Cada una sigue el flujo de docs/arquitectura.md (sección 3):
// verifica el rol, valida los datos, aplica las reglas de `rules.ts` y escribe.

import { revalidatePath } from "next/cache";
import { requerirRol } from "@/shared/auth";
import { db } from "@/shared/db";
import { adhesion } from "@/shared/db/schema";
import { obtenerSituacionDeAdhesion } from "./queries";
import { direccionDelDetalle, motivoParaNoAdherir, YA_ADHERISTE } from "./rules";

/** Lo que devuelve una acción a la pantalla: si salió bien, o el mensaje que se le muestra al vecino. */
export type ResultadoDeAccion = { ok: true } | { ok: false; error: string };

/**
 * "Yo también" (M6): el vecino con sesión adhiere a un reclamo, si `motivoParaNoAdherir` lo permite.
 * Solo los vecinos pueden adherir; a cualquier otro rol, `requerirRol` lo corta con `AccesoDenegado`.
 */
export async function adherirAReclamo(reclamoId: number): Promise<ResultadoDeAccion> {
  const vecino = await requerirRol("vecino");
  // Llega desde el navegador: puede traer cualquier número, aunque TypeScript diga otra cosa.
  if (!Number.isSafeInteger(reclamoId) || reclamoId <= 0) return { ok: false, error: "Ese reclamo no existe." };

  const situacion = await obtenerSituacionDeAdhesion(reclamoId, vecino.id);
  if (!situacion) return { ok: false, error: "Ese reclamo no existe." };
  const motivo = motivoParaNoAdherir(situacion);
  if (motivo) return { ok: false, error: motivo };

  // Si el vecino toca dos veces seguidas, los dos pedidos pueden pasar el control de arriba. La
  // base admite una sola adhesión por vecino y reclamo (`adhesion_reclamo_usuario_unico`): la
  // segunda no se guarda y se avisa igual que si ya hubiera adherido.
  const guardadas = await db
    .insert(adhesion)
    .values({ reclamoId, usuarioId: vecino.id })
    .onConflictDoNothing()
    .returning({ id: adhesion.id });
  if (guardadas.length === 0) return { ok: false, error: YA_ADHERISTE };

  // El detalle (M5) muestra la cantidad de adhesiones.
  revalidatePath(direccionDelDetalle(reclamoId));
  return { ok: true };
}
