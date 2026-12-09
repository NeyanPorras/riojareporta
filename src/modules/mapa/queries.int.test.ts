// Test de integración de la consulta de reclamos del mapa (M2), contra la base de tests real
// (`npm run test:int`).
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { area, categoria, ESTADOS_RECLAMO, reclamo, usuario, type EstadoReclamo } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { obtenerReclamosDelMapa } from "./queries";

let bache: number;
let alumbrado: number;
let vecina: string;

// Puntos de la ciudad de La Rioja (x = longitud, y = latitud).
const PLAZA = { x: -66.8558, y: -29.4131 };
const PARQUE = { x: -66.8432, y: -29.4255 };

beforeEach(async () => {
  await limpiarBase();
  const [vial, luz] = await db
    .insert(area)
    .values([{ nombre: "Mantenimiento vial" }, { nombre: "Electromecánica" }])
    .returning();
  [{ id: bache }, { id: alumbrado }] = await db
    .insert(categoria)
    .values([
      { nombre: "Bache", areaId: vial.id },
      { nombre: "Alumbrado", areaId: luz.id },
    ])
    .returning({ id: categoria.id });
  [{ id: vecina }] = await db
    .insert(usuario)
    .values({ id: "vecina", nombre: "Vecina de La Rioja", email: "vecina@ejemplo.com" })
    .returning({ id: usuario.id });
});

function crearReclamo(datos: { categoriaId: number; estado?: EstadoReclamo; ubicacion?: { x: number; y: number } }) {
  return db
    .insert(reclamo)
    .values({ usuarioId: vecina, ubicacion: PLAZA, descripcion: "Descripción privada", ...datos })
    .returning({ id: reclamo.id })
    .then(([fila]) => fila.id);
}

describe("obtenerReclamosDelMapa", () => {
  it("devuelve cada reclamo con su ubicación, estado y categoría, y nada más", async () => {
    const id = await crearReclamo({ categoriaId: bache, ubicacion: PARQUE });

    const reclamos = await obtenerReclamosDelMapa();

    // `toStrictEqual` falla si aparece cualquier otro dato, por ejemplo quién hizo el reclamo o su descripción.
    expect(reclamos).toStrictEqual([
      { id, ubicacion: PARQUE, estado: "recibido", categoriaId: bache, categoria: "Bache" },
    ]);
  });

  it("muestra los reclamos en todos los estados menos anulado", async () => {
    for (const estado of ESTADOS_RECLAMO) await crearReclamo({ categoriaId: bache, estado });

    const estados = (await obtenerReclamosDelMapa()).map((r) => r.estado);

    expect(estados).toEqual(["recibido", "en_proceso", "resuelto", "rechazado"]);
    expect(estados).not.toContain("anulado");
  });

  it("un reclamo que su vecino anula deja de aparecer", async () => {
    const id = await crearReclamo({ categoriaId: bache });
    expect(await obtenerReclamosDelMapa()).toHaveLength(1);

    await db.update(reclamo).set({ estado: "anulado" }).where(eq(reclamo.id, id));

    expect(await obtenerReclamosDelMapa()).toEqual([]);
  });

  it("con una categoría, devuelve solo los reclamos de esa categoría", async () => {
    const baches = [await crearReclamo({ categoriaId: bache }), await crearReclamo({ categoriaId: bache })];
    const luminaria = await crearReclamo({ categoriaId: alumbrado });
    await crearReclamo({ categoriaId: alumbrado, estado: "anulado" });

    expect((await obtenerReclamosDelMapa({ categoriaId: bache })).map((r) => r.id)).toEqual(baches);
    expect(await obtenerReclamosDelMapa({ categoriaId: alumbrado })).toEqual([
      expect.objectContaining({ id: luminaria, categoria: "Alumbrado" }),
    ]);
  });

  it("sin categoría, devuelve los de todas, ordenados por número de reclamo", async () => {
    const ids = [
      await crearReclamo({ categoriaId: alumbrado }),
      await crearReclamo({ categoriaId: bache }),
      await crearReclamo({ categoriaId: alumbrado }),
    ];

    expect((await obtenerReclamosDelMapa()).map((r) => r.id)).toEqual(ids);
  });

  it("con una categoría que no tiene reclamos, o que no existe, devuelve una lista vacía", async () => {
    await crearReclamo({ categoriaId: bache });

    expect(await obtenerReclamosDelMapa({ categoriaId: alumbrado })).toEqual([]);
    expect(await obtenerReclamosDelMapa({ categoriaId: 999 })).toEqual([]);
  });

  it("sigue mostrando los reclamos de una categoría dada de baja", async () => {
    const id = await crearReclamo({ categoriaId: bache });

    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, bache));

    expect(await obtenerReclamosDelMapa()).toEqual([expect.objectContaining({ id, categoria: "Bache" })]);
  });
});
