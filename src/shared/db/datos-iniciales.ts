// Datos iniciales: las áreas municipales y las categorías de reclamo con las que arranca la app
// (ver la pantalla 10, Administración, en docs/wireframes). Se cargan con `npm run db:seed`.
// Después, los administradores las gestionan desde la app (G8 y G9).
import { inArray } from "drizzle-orm";
import type { db as baseDeLaApp } from "./index";
import { area, categoria } from "./schema";

export const AREAS_INICIALES = [
  "Mantenimiento vial",
  "Dirección General de Electromecánica",
  "Secretaría de Ambiente",
  "Dirección de Arbolado",
] as const;

type AreaInicial = (typeof AREAS_INICIALES)[number];

export const CATEGORIAS_INICIALES: readonly { nombre: string; area: AreaInicial }[] = [
  { nombre: "Bache", area: "Mantenimiento vial" },
  { nombre: "Alumbrado", area: "Dirección General de Electromecánica" },
  { nombre: "Basural", area: "Secretaría de Ambiente" },
  { nombre: "Poda", area: "Dirección de Arbolado" },
];

// Carga las áreas y categorías iniciales, pero solo en una base sin áreas: la primera vez, o en una
// base de tests recién vaciada. Si ya hay alguna área, no hace nada. Así no vuelve a crear un área
// o una categoría que un administrador renombró (#113): buscarlas por nombre no la encontraría y la
// crearía otra vez. Tampoco toca lo que ya existe, aunque esté editado o dado de baja.
// Devuelve cuántas filas agregó.
export async function cargarDatosIniciales(base: typeof baseDeLaApp) {
  return base.transaction(async (tx) => {
    // Una categoría siempre tiene su área: sin áreas, tampoco hay categorías.
    const [alguna] = await tx.select({ id: area.id }).from(area).limit(1);
    if (alguna) return { areas: 0, categorias: 0 };

    // `onConflictDoNothing`: si dos procesos cargan a la vez una base vacía, como los tests de punta
    // a punta, los dos ven la tabla vacía. El segundo espera al primero y no agrega nada, en lugar de fallar.
    const areasNuevas = await tx
      .insert(area)
      .values(AREAS_INICIALES.map((nombre) => ({ nombre })))
      .onConflictDoNothing({ target: area.nombre })
      .returning({ id: area.id });

    const areas = await tx
      .select({ id: area.id, nombre: area.nombre })
      .from(area)
      .where(inArray(area.nombre, [...AREAS_INICIALES]));
    const idDeArea = new Map(areas.map(({ id, nombre }) => [nombre, id]));

    const categoriasNuevas = await tx
      .insert(categoria)
      .values(CATEGORIAS_INICIALES.map(({ nombre, area }) => ({ nombre, areaId: idDeArea.get(area)! })))
      .onConflictDoNothing({ target: categoria.nombre })
      .returning({ id: categoria.id });

    return { areas: areasNuevas.length, categorias: categoriasNuevas.length };
  });
}
