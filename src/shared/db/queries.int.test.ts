// Test de integración de ejemplo: corre contra la base de tests real (`npm run test:int`).
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./index";
import { obtenerEstadoBase } from "./queries";
import { area, categoria } from "./schema";
import { limpiarBase } from "./tests/limpiar-base";

beforeEach(limpiarBase);

describe("base de tests", () => {
  it("es una base aparte de la de desarrollo, terminada en _test", async () => {
    const { rows } = await db.execute<{ base: string }>(sql`select current_database() as base`);
    expect(rows[0].base).toMatch(/_test$/);
  });

  it("tiene PostGIS activo", async () => {
    const estado = await obtenerEstadoBase();
    expect(estado.postgis).toMatch(/^\d+\.\d+/);
  });

  it("tiene las tablas de la migración: guarda un área con su categoría", async () => {
    const [alumbrado] = await db.insert(area).values({ nombre: "Alumbrado Público" }).returning();
    await db.insert(categoria).values({ nombre: "Luminaria apagada", areaId: alumbrado.id });

    const categorias = await db.select().from(categoria).where(eq(categoria.areaId, alumbrado.id));
    expect(categorias).toEqual([
      expect.objectContaining({ nombre: "Luminaria apagada", areaId: alumbrado.id, activa: true }),
    ]);
  });

  it("empieza cada test con las tablas vacías y los id desde 1", async () => {
    expect(await db.select().from(area)).toEqual([]);
    const [nueva] = await db.insert(area).values({ nombre: "Arbolado" }).returning();
    expect(nueva.id).toBe(1);
  });
});
