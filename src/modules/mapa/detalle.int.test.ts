// Test de integración de la consulta del detalle de reclamo (M5), contra la base de tests real
// (`npm run test:int`).
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { adhesion, area, categoria, reclamo, reclamoFoto, usuario, type EstadoReclamo } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { obtenerDetalleDelReclamo } from "./detalle";

let bache: number;
const PLAZA = { x: -66.8558, y: -29.4131 };

beforeEach(async () => {
  await limpiarBase();
  const [vial] = await db.insert(area).values({ nombre: "Mantenimiento vial" }).returning();
  [{ id: bache }] = await db
    .insert(categoria)
    .values({ nombre: "Bache", areaId: vial.id })
    .returning({ id: categoria.id });
  await db.insert(usuario).values(
    ["vecina", "vecino-1", "vecino-2"].map((id) => ({ id, nombre: id, email: `${id}@ejemplo.com` })),
  );
});

function crearReclamo(datos: { estado?: EstadoReclamo; direccion?: string } = {}) {
  return db
    .insert(reclamo)
    .values({ usuarioId: "vecina", categoriaId: bache, ubicacion: PLAZA, descripcion: "Descripción privada", ...datos })
    .returning({ id: reclamo.id })
    .then(([fila]) => fila.id);
}

describe("obtenerDetalleDelReclamo", () => {
  it("devuelve fotos, categoría, estado, dirección y adhesiones, y nada más", async () => {
    const id = await crearReclamo({ estado: "en_proceso", direccion: "San Nicolás de Bari 500" });
    await db.insert(reclamoFoto).values([
      { reclamoId: id, url: "https://fotos.test/primera.jpg" },
      { reclamoId: id, url: "https://fotos.test/segunda.jpg" },
    ]);
    await db.insert(adhesion).values([
      { reclamoId: id, usuarioId: "vecino-1" },
      { reclamoId: id, usuarioId: "vecino-2" },
    ]);

    // `toStrictEqual` falla si aparece cualquier otro dato, por ejemplo quién hizo el reclamo o su descripción.
    expect(await obtenerDetalleDelReclamo(id)).toStrictEqual({
      id,
      categoria: "Bache",
      estado: "en_proceso",
      direccion: "San Nicolás de Bari 500",
      fotos: ["https://fotos.test/primera.jpg", "https://fotos.test/segunda.jpg"],
      adhesiones: 2,
    });
  });

  it("solo cuenta las fotos y adhesiones de ese reclamo", async () => {
    const id = await crearReclamo();
    const otro = await crearReclamo();
    await db.insert(reclamoFoto).values({ reclamoId: otro, url: "https://fotos.test/otro.jpg" });
    await db.insert(adhesion).values({ reclamoId: otro, usuarioId: "vecino-1" });

    expect(await obtenerDetalleDelReclamo(id)).toMatchObject({ fotos: [], adhesiones: 0, direccion: null });
  });

  it("no devuelve un reclamo anulado ni uno que no existe", async () => {
    const anulado = await crearReclamo({ estado: "anulado" });

    expect(await obtenerDetalleDelReclamo(anulado)).toBeUndefined();
    expect(await obtenerDetalleDelReclamo(anulado + 1000)).toBeUndefined();
  });

  it("devuelve los reclamos resueltos y rechazados, que siguen en el mapa", async () => {
    for (const estado of ["resuelto", "rechazado"] as const) {
      const id = await crearReclamo({ estado });
      expect((await obtenerDetalleDelReclamo(id))?.estado).toBe(estado);
    }
  });
});
