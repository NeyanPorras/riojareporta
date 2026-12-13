// Test de integración de la consulta de reclamos cercanos (M8), contra la base de tests real
// (`npm run test:int`).
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import type { PuntoGps } from "@/shared/db/punto-gps";
import { area, categoria, ESTADOS_RECLAMO, reclamo, usuario, type EstadoReclamo } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { desplazarPunto, type Direccion } from "@/shared/ui/punto-del-mapa";
import { obtenerReclamosCercanos } from "./cercanos";

let bache: number;
let alumbrado: number;

// Plaza 25 de Mayo, en la ciudad de La Rioja (x = longitud, y = latitud).
const PLAZA: PuntoGps = { x: -66.8558, y: -29.4131 };

/** Un punto a `metros` de la plaza, hacia `direccion`. */
function aMetros(metros: number, direccion: Direccion = "norte"): PuntoGps {
  const [x, y] = desplazarPunto([PLAZA.x, PLAZA.y], direccion, metros);
  return { x, y };
}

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
  await db.insert(usuario).values({ id: "vecina", nombre: "Vecina de La Rioja", email: "vecina@ejemplo.com" });
});

function crearReclamo(ubicacion: PuntoGps, datos: { categoriaId?: number; estado?: EstadoReclamo } = {}) {
  return db
    .insert(reclamo)
    .values({ usuarioId: "vecina", categoriaId: bache, ubicacion, descripcion: "Descripción privada", ...datos })
    .returning({ id: reclamo.id })
    .then(([fila]) => fila.id);
}

describe("obtenerReclamosCercanos", () => {
  it("con un usuario para excluir, no devuelve los reclamos de ese usuario (#162)", async () => {
    await db.insert(usuario).values({ id: "otra", nombre: "Otra vecina", email: "otra@ejemplo.com" });
    await crearReclamo(aMetros(5));
    const deOtra = await db
      .insert(reclamo)
      .values({ usuarioId: "otra", categoriaId: bache, ubicacion: aMetros(20) })
      .returning({ id: reclamo.id })
      .then(([fila]) => fila.id);

    const cercanos = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache, excluirUsuarioId: "vecina" });

    expect(cercanos.map((r) => r.id)).toEqual([deOtra]);
  });

  it("encuentra uno a 25 m y no uno a 40 m ni uno de otra categoría", async () => {
    const a25 = await crearReclamo(aMetros(25));
    await crearReclamo(aMetros(40, "este"));
    await crearReclamo(aMetros(10, "sur"), { categoriaId: alumbrado });

    const cercanos = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache });

    expect(cercanos.map((r) => r.id)).toEqual([a25]);
  });

  it("devuelve el número, el estado, la ubicación y la distancia en metros, y nada más", async () => {
    const ubicacion = aMetros(25);
    const id = await crearReclamo(ubicacion, { estado: "en_proceso" });

    const [cercano] = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache });

    // `toStrictEqual` falla si aparece cualquier otro dato, por ejemplo quién hizo el reclamo o su descripción.
    expect(cercano).toStrictEqual({ id, estado: "en_proceso", ubicacion, distancia: expect.any(Number) });
    expect(cercano.distancia).toBeCloseTo(25, 0);
  });

  it("incluye un reclamo a 29,9 m y no uno a 31 m", async () => {
    const a30 = await crearReclamo(aMetros(29.9, "oeste"));
    await crearReclamo(aMetros(31, "este"));

    const cercanos = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache });

    expect(cercanos.map((r) => r.id)).toEqual([a30]);
  });

  it("los ordena del más cercano al más lejano", async () => {
    const a20 = await crearReclamo(aMetros(20, "este"));
    const a5 = await crearReclamo(aMetros(5));
    const a12 = await crearReclamo(aMetros(12, "sur"));

    const cercanos = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache });

    expect(cercanos.map((r) => r.id)).toEqual([a5, a12, a20]);
  });

  it("solo tiene en cuenta los reclamos recibidos o en proceso", async () => {
    const porEstado = new Map<EstadoReclamo, number>();
    for (const estado of ESTADOS_RECLAMO) porEstado.set(estado, await crearReclamo(aMetros(10), { estado }));

    const cercanos = await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache });

    expect(cercanos.map((r) => r.id).sort()).toEqual([porEstado.get("recibido"), porEstado.get("en_proceso")].sort());
  });

  it("devuelve una lista vacía si no hay ninguno cerca", async () => {
    await crearReclamo(aMetros(500));

    expect(await obtenerReclamosCercanos({ ubicacion: PLAZA, categoriaId: bache })).toEqual([]);
  });
});
