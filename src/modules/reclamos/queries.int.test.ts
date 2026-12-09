// Test de integración de las consultas del módulo `reclamos`, contra la base de tests real
// (`npm run test:int`).
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { cargarDatosIniciales } from "@/shared/db/datos-iniciales";
import { area, categoria } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { obtenerCategoriasParaReclamar } from "./queries";

beforeEach(limpiarBase);

describe("obtenerCategoriasParaReclamar", () => {
  it("devuelve las 4 categorías iniciales, en el orden en que se cargaron, con su id y su nombre", async () => {
    await cargarDatosIniciales(db);
    const ids = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
    const idDe = (nombre: string) => ids.find((c) => c.nombre === nombre)!.id;

    expect(await obtenerCategoriasParaReclamar()).toStrictEqual([
      { id: idDe("Bache"), nombre: "Bache" },
      { id: idDe("Alumbrado"), nombre: "Alumbrado" },
      { id: idDe("Basural"), nombre: "Basural" },
      { id: idDe("Poda"), nombre: "Poda" },
    ]);
  });

  it("no ofrece una categoría dada de baja", async () => {
    await cargarDatosIniciales(db);
    await db.update(categoria).set({ activa: false }).where(eq(categoria.nombre, "Basural"));

    const nombres = (await obtenerCategoriasParaReclamar()).map((c) => c.nombre);

    expect(nombres).toEqual(["Bache", "Alumbrado", "Poda"]);
  });

  it("ofrece una categoría nueva que agrega un administrador", async () => {
    await cargarDatosIniciales(db);
    const [vial] = await db.select().from(area).where(eq(area.nombre, "Mantenimiento vial"));
    await db.insert(categoria).values({ nombre: "Semáforo roto", areaId: vial.id });

    const nombres = (await obtenerCategoriasParaReclamar()).map((c) => c.nombre);

    expect(nombres).toEqual(["Bache", "Alumbrado", "Basural", "Poda", "Semáforo roto"]);
  });

  it("sin categorías cargadas devuelve una lista vacía", async () => {
    expect(await obtenerCategoriasParaReclamar()).toEqual([]);
  });
});
