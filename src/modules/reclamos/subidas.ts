import { and, asc, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/shared/db";
import { subidaFoto } from "@/shared/db/schema";
import type { Almacenamiento } from "@/shared/storage";
import { enlacesDeFotosYaUsados } from "./queries";
import { FOTOS_POR_DIA, HORAS_PARA_USAR_UNA_FOTO } from "./rules";

// Fotos con URL de subida pedida (#140, docs/arquitectura.md, "Fotos"): el límite por vecino y la
// limpieza de las que no quedaron en ningún reclamo. Solo se usa desde el servidor.

/** Cuántas fotos anotadas revisa la limpieza cada vez, para no demorar al servidor. */
const FOTOS_POR_LIMPIEZA = 20;

/** Momento a partir del cual una subida todavía cuenta como reciente. */
const haceUnDia = () => sql`now() - make_interval(hours => ${HORAS_PARA_USAR_UNA_FOTO})`;

/**
 * Anota que el vecino pidió subir una foto a `ruta`, si no llegó a `FOTOS_POR_DIA` en las últimas
 * `HORAS_PARA_USAR_UNA_FOTO` horas. Devuelve `false` si llegó, sin dejarla anotada.
 *
 * Primero anota y después cuenta, incluida la nueva: si dos pedidos llegan a la vez cuando le
 * queda una, los dos cuentan de más y se rechazan, en lugar de pasarse los dos del límite.
 */
export async function anotarSubida(usuarioId: string, ruta: string): Promise<boolean> {
  const [{ id }] = await db.insert(subidaFoto).values({ usuarioId, ruta }).returning({ id: subidaFoto.id });
  const [{ cantidad }] = await db
    .select({ cantidad: count() })
    .from(subidaFoto)
    .where(and(eq(subidaFoto.usuarioId, usuarioId), gte(subidaFoto.creadoEn, haceUnDia())));
  if (cantidad <= FOTOS_POR_DIA) return true;
  await db.delete(subidaFoto).where(eq(subidaFoto.id, id));
  return false;
}

type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Deja de anotar las fotos de un reclamo recién creado: ya están en uso y la limpieza no las toca. */
export async function olvidarSubidas(tx: Transaccion, rutas: readonly string[]): Promise<void> {
  if (rutas.length === 0) return;
  await tx.delete(subidaFoto).where(inArray(subidaFoto.ruta, [...rutas]));
}

/**
 * Borra del almacenamiento las fotos anotadas hace más de `HORAS_PARA_USAR_UNA_FOTO` horas que no
 * están en ningún reclamo, y deja de anotarlas. Revisa hasta `FOTOS_POR_LIMPIEZA` por vez, de la
 * más vieja a la más nueva. Si una ya está en un reclamo, no la borra: solo deja de anotarla. Si el
 * almacenamiento no responde, la deja anotada para la próxima vez.
 */
export async function limpiarFotosSinUsar(almacenamiento: Almacenamiento): Promise<void> {
  const viejas = await db
    .select({ id: subidaFoto.id, ruta: subidaFoto.ruta })
    .from(subidaFoto)
    .where(lt(subidaFoto.creadoEn, haceUnDia()))
    .orderBy(asc(subidaFoto.creadoEn))
    .limit(FOTOS_POR_LIMPIEZA);
  if (viejas.length === 0) return;

  const usadas = new Set(await enlacesDeFotosYaUsados(viejas.map(({ ruta }) => almacenamiento.enlaceDeRuta(ruta))));
  const resueltas: number[] = [];
  for (const { id, ruta } of viejas) {
    if (!usadas.has(almacenamiento.enlaceDeRuta(ruta))) {
      try {
        await almacenamiento.borrarFoto(ruta);
      } catch (error) {
        console.error("No se pudo borrar una foto que no se usó", ruta, error);
        continue;
      }
    }
    resueltas.push(id);
  }
  if (resueltas.length > 0) await db.delete(subidaFoto).where(inArray(subidaFoto.id, resueltas));
}
