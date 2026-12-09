import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { cargarDatosIniciales } from "./datos-iniciales";
import { db } from "./index";
import { area, categoria } from "./schema";
import { limpiarBase } from "./tests/limpiar-base";

beforeEach(limpiarBase);

async function categoriasConArea() {
  return db
    .select({ nombre: categoria.nombre, area: area.nombre, activa: categoria.activa })
    .from(categoria)
    .innerJoin(area, eq(categoria.areaId, area.id))
    .orderBy(asc(categoria.id));
}

describe("cargarDatosIniciales", () => {
  it("carga las 4 áreas y las 4 categorías, activas y con su área", async () => {
    await cargarDatosIniciales(db);

    const areas = await db.select({ nombre: area.nombre, activa: area.activa }).from(area).orderBy(asc(area.id));
    expect(areas).toEqual([
      { nombre: "Mantenimiento vial", activa: true },
      { nombre: "Dirección General de Electromecánica", activa: true },
      { nombre: "Secretaría de Ambiente", activa: true },
      { nombre: "Dirección de Arbolado", activa: true },
    ]);
    expect(await categoriasConArea()).toEqual([
      { nombre: "Bache", area: "Mantenimiento vial", activa: true },
      { nombre: "Alumbrado", area: "Dirección General de Electromecánica", activa: true },
      { nombre: "Basural", area: "Secretaría de Ambiente", activa: true },
      { nombre: "Poda", area: "Dirección de Arbolado", activa: true },
    ]);
  });

  it("se puede correr más de una vez sin duplicar datos", async () => {
    await cargarDatosIniciales(db);
    await cargarDatosIniciales(db);

    expect(await db.$count(area)).toBe(4);
    expect(await db.$count(categoria)).toBe(4);
  });

  it("no pisa los cambios que ya se hicieron sobre los datos cargados", async () => {
    await cargarDatosIniciales(db);
    await db.update(categoria).set({ activa: false }).where(eq(categoria.nombre, "Poda"));

    await cargarDatosIniciales(db);

    const [poda] = await db.select().from(categoria).where(eq(categoria.nombre, "Poda"));
    expect(poda.activa).toBe(false);
  });

  it("informa cuántas áreas y categorías agregó", async () => {
    expect(await cargarDatosIniciales(db)).toEqual({ areas: 4, categorias: 4 });
    expect(await cargarDatosIniciales(db)).toEqual({ areas: 0, categorias: 0 });
  });
});
