// Tests de integración de las consultas del módulo: la bandeja del área (G2), la gestión de un
// reclamo (G6) y la administración de categorías (G8), contra la base de tests real (`npm run test:int`).
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import {
  adhesion,
  area,
  categoria,
  ESTADOS_RECLAMO,
  historialEstado,
  reclamo,
  reclamoFoto,
  usuario,
  type EstadoReclamo,
} from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import {
  obtenerAreasParaElegir,
  obtenerBandejaDelArea,
  obtenerCategoria,
  obtenerCategoriasDeLaBandeja,
  obtenerCategoriasParaAdministrar,
  obtenerNombreDelArea,
  obtenerReclamoParaGestionar,
} from "./queries";

let electromecanica: number;
let vial: number;
let alumbrado: number;
let semaforo: number;
let bache: number;
let vecina: string;
let operador: { areaId: number };

const PLAZA = { x: -66.8558, y: -29.4131 };

beforeEach(async () => {
  await limpiarBase();
  [{ id: electromecanica }, { id: vial }] = await db
    .insert(area)
    .values([{ nombre: "Electromecánica" }, { nombre: "Mantenimiento vial" }])
    .returning({ id: area.id });
  // Electromecánica atiende dos categorías: la bandeja tiene que traer las dos.
  [{ id: alumbrado }, { id: semaforo }, { id: bache }] = await db
    .insert(categoria)
    .values([
      { nombre: "Alumbrado", areaId: electromecanica },
      { nombre: "Semáforo", areaId: electromecanica },
      { nombre: "Bache", areaId: vial },
    ])
    .returning({ id: categoria.id });
  [{ id: vecina }] = await db
    .insert(usuario)
    .values({ id: "vecina", nombre: "Vecina de La Rioja", email: "vecina@ejemplo.com" })
    .returning({ id: usuario.id });
  const [fila] = await db
    .insert(usuario)
    .values({ id: "operador", nombre: "Operador", email: "operador@ejemplo.com", rol: "operador", areaId: electromecanica })
    .returning({ areaId: usuario.areaId });
  operador = { areaId: fila.areaId! };
});

function crearReclamo(datos: { categoriaId: number; estado?: EstadoReclamo; creadoEn?: Date; direccion?: string }) {
  return db
    .insert(reclamo)
    .values({ usuarioId: vecina, ubicacion: PLAZA, descripcion: "Descripción", ...datos })
    .returning({ id: reclamo.id })
    .then(([fila]) => fila.id);
}

// Suma `cantidad` adhesiones de vecinos distintos (la base no admite dos del mismo vecino).
async function adherir(reclamoId: number, cantidad: number) {
  for (let i = 0; i < cantidad; i++) {
    const id = `adherente-${reclamoId}-${i}`;
    await db.insert(usuario).values({ id, nombre: "Vecino", email: `${id}@ejemplo.com` });
    await db.insert(adhesion).values({ reclamoId, usuarioId: id });
  }
}

describe("obtenerBandejaDelArea", () => {
  it("devuelve cada reclamo con los datos de la tabla de la bandeja, y nada más", async () => {
    const creadoEn = new Date("2026-03-12T10:00:00Z");
    const id = await crearReclamo({ categoriaId: alumbrado, creadoEn, direccion: "Av. Ortiz de Ocampo y Bolívar" });
    await adherir(id, 2);

    // `toStrictEqual` falla si aparece cualquier otro dato, por ejemplo quién hizo el reclamo.
    expect(await obtenerBandejaDelArea(operador.areaId)).toStrictEqual([
      {
        id,
        categoriaId: alumbrado,
        categoria: "Alumbrado",
        area: "Electromecánica",
        direccion: "Av. Ortiz de Ocampo y Bolívar",
        creadoEn,
        adhesiones: 2,
        estado: "recibido",
      },
    ]);
  });

  it("un operador recibe solo los reclamos de las categorías de su área", async () => {
    const luminaria = await crearReclamo({ categoriaId: alumbrado });
    const semaforoRoto = await crearReclamo({ categoriaId: semaforo });
    const pozo = await crearReclamo({ categoriaId: bache });

    expect((await obtenerBandejaDelArea(operador.areaId)).map((r) => r.id)).toEqual([luminaria, semaforoRoto]);
    expect((await obtenerBandejaDelArea(vial)).map((r) => r.id)).toEqual([pozo]);
  });

  it("ordena de mayor a menor cantidad de adhesiones y cuenta cero si no tiene", async () => {
    const [pocas, ninguna, muchas] = [
      await crearReclamo({ categoriaId: alumbrado }),
      await crearReclamo({ categoriaId: semaforo }),
      await crearReclamo({ categoriaId: alumbrado }),
    ];
    await adherir(pocas, 1);
    await adherir(muchas, 3);
    // Las adhesiones de un reclamo de otra área no se suman a ninguno de estos.
    await adherir(await crearReclamo({ categoriaId: bache }), 5);

    const bandeja = await obtenerBandejaDelArea(operador.areaId);

    expect(bandeja.map((r) => [r.id, r.adhesiones])).toEqual([
      [muchas, 3],
      [pocas, 1],
      [ninguna, 0],
    ]);
  });

  it("si empatan en adhesiones, va primero el más antiguo", async () => {
    const nuevo = await crearReclamo({ categoriaId: alumbrado, creadoEn: new Date("2026-03-12T10:00:00Z") });
    const viejo = await crearReclamo({ categoriaId: alumbrado, creadoEn: new Date("2026-03-01T10:00:00Z") });
    await adherir(nuevo, 2);
    await adherir(viejo, 2);

    expect((await obtenerBandejaDelArea(operador.areaId)).map((r) => r.id)).toEqual([viejo, nuevo]);
  });

  it("muestra los reclamos en todos los estados menos anulado", async () => {
    for (const estado of ESTADOS_RECLAMO) await crearReclamo({ categoriaId: alumbrado, estado });

    const estados = (await obtenerBandejaDelArea(operador.areaId)).map((r) => r.estado);

    expect(estados).toEqual(["recibido", "en_proceso", "resuelto", "rechazado"]);
  });

  it("muestra los reclamos de una categoría desactivada, porque siguen pendientes", async () => {
    // Desactivar una categoría (pantalla 10) evita reclamos nuevos, pero los que ya existen siguen
    // esperando respuesta. La consulta de categorías de `reclamos` sí filtra por `activa`: esta no.
    const id = await crearReclamo({ categoriaId: semaforo });
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, semaforo));

    expect((await obtenerBandejaDelArea(operador.areaId)).map((r) => r.id)).toEqual([id]);
  });

  it("sin área, como la del administrador, trae los reclamos de todas las áreas, con el área de cada uno", async () => {
    const luminaria = await crearReclamo({ categoriaId: alumbrado });
    const pozo = await crearReclamo({ categoriaId: bache });
    await adherir(pozo, 1);
    await crearReclamo({ categoriaId: bache, estado: "anulado" });

    expect((await obtenerBandejaDelArea(undefined)).map((r) => [r.id, r.area])).toEqual([
      [pozo, "Mantenimiento vial"],
      [luminaria, "Electromecánica"],
    ]);
  });

  it("un área sin reclamos tiene la bandeja vacía", async () => {
    await crearReclamo({ categoriaId: bache });

    expect(await obtenerBandejaDelArea(operador.areaId)).toEqual([]);
  });
});

describe("obtenerBandejaDelArea con filtros (G4)", () => {
  it("con un estado, trae solo los reclamos en ese estado", async () => {
    const recibido = await crearReclamo({ categoriaId: alumbrado });
    const enProceso = await crearReclamo({ categoriaId: alumbrado, estado: "en_proceso" });
    await crearReclamo({ categoriaId: semaforo, estado: "resuelto" });

    expect((await obtenerBandejaDelArea(operador.areaId, { estado: "en_proceso" })).map((r) => r.id)).toStrictEqual([enProceso]);
    expect((await obtenerBandejaDelArea(operador.areaId, { estado: "recibido" })).map((r) => r.id)).toStrictEqual([recibido]);
  });

  it("con una categoría, trae solo los reclamos de esa categoría", async () => {
    const deAlumbrado = await crearReclamo({ categoriaId: alumbrado });
    await crearReclamo({ categoriaId: semaforo });

    expect((await obtenerBandejaDelArea(operador.areaId, { categoriaId: alumbrado })).map((r) => r.id)).toStrictEqual([
      deAlumbrado,
    ]);
  });

  it("con los dos filtros, trae los que cumplen los dos", async () => {
    const buscado = await crearReclamo({ categoriaId: alumbrado, estado: "en_proceso" });
    await crearReclamo({ categoriaId: alumbrado });
    await crearReclamo({ categoriaId: semaforo, estado: "en_proceso" });

    const filtrados = await obtenerBandejaDelArea(operador.areaId, { estado: "en_proceso", categoriaId: alumbrado });

    expect(filtrados.map((r) => r.id)).toStrictEqual([buscado]);
  });

  it("una categoría de otra área no muestra sus reclamos en la bandeja del operador", async () => {
    await crearReclamo({ categoriaId: bache });

    expect(await obtenerBandejaDelArea(operador.areaId, { categoriaId: bache })).toStrictEqual([]);
  });

  it("filtrar por anulado no trae nada: los anulados nunca aparecen en la bandeja", async () => {
    await crearReclamo({ categoriaId: alumbrado, estado: "anulado" });

    expect(await obtenerBandejaDelArea(operador.areaId, { estado: "anulado" })).toStrictEqual([]);
  });

  it("sin área, como la del administrador, filtra entre todas las áreas", async () => {
    const deBache = await crearReclamo({ categoriaId: bache });
    await crearReclamo({ categoriaId: alumbrado });

    expect((await obtenerBandejaDelArea(undefined, { categoriaId: bache })).map((r) => r.id)).toStrictEqual([deBache]);
  });
});

describe("obtenerReclamoParaGestionar (G6)", () => {
  it("devuelve todos los datos del reclamo, con sus fotos y su historial en orden, y nada más", async () => {
    const creadoEn = new Date("2026-03-12T13:41:00Z");
    const id = await crearReclamo({ categoriaId: alumbrado, creadoEn, direccion: "Av. Ortiz de Ocampo y Bolívar" });
    await adherir(id, 2);
    await db.insert(reclamoFoto).values([
      { reclamoId: id, url: "https://fotos.ejemplo.com/1.jpg" },
      { reclamoId: id, url: "https://fotos.ejemplo.com/2.jpg" },
    ]);
    await db.insert(historialEstado).values([
      // Se cargan desordenados: la consulta los ordena por fecha.
      {
        reclamoId: id,
        usuarioId: "operador",
        estadoAnterior: "recibido",
        estadoNuevo: "en_proceso",
        observacion: "Se asignó cuadrilla",
        creadoEn: new Date("2026-03-13T12:12:00Z"),
      },
      { reclamoId: id, usuarioId: vecina, estadoAnterior: null, estadoNuevo: "recibido", creadoEn },
    ]);
    await db.update(reclamo).set({ estado: "en_proceso" }).where(eq(reclamo.id, id));

    // `toStrictEqual` falla si aparece cualquier otro dato, por ejemplo el correo de quien hizo el reclamo.
    expect(await obtenerReclamoParaGestionar(id, operador.areaId)).toStrictEqual({
      id,
      categoria: "Alumbrado",
      area: "Electromecánica",
      estado: "en_proceso",
      descripcion: "Descripción",
      direccion: "Av. Ortiz de Ocampo y Bolívar",
      ubicacion: PLAZA,
      creadoEn,
      adhesiones: 2,
      fotos: ["https://fotos.ejemplo.com/1.jpg", "https://fotos.ejemplo.com/2.jpg"],
      historial: [
        {
          estadoAnterior: null,
          estadoNuevo: "recibido",
          observacion: null,
          creadoEn,
          quien: { nombre: "Vecina de La Rioja", rol: "vecino" },
        },
        {
          estadoAnterior: "recibido",
          estadoNuevo: "en_proceso",
          observacion: "Se asignó cuadrilla",
          creadoEn: new Date("2026-03-13T12:12:00Z"),
          quien: { nombre: "Operador", rol: "operador" },
        },
      ],
    });
  });

  it("un reclamo sin fotos, sin adhesiones y sin historial trae listas vacías y cero", async () => {
    const id = await crearReclamo({ categoriaId: alumbrado });

    expect(await obtenerReclamoParaGestionar(id, operador.areaId)).toMatchObject({
      direccion: null,
      adhesiones: 0,
      fotos: [],
      historial: [],
    });
  });

  it("si dos cambios tienen la misma fecha, van en el orden en que se guardaron", async () => {
    const id = await crearReclamo({ categoriaId: alumbrado });
    const mismaFecha = new Date("2026-03-13T12:00:00Z");
    await db.insert(historialEstado).values([
      { reclamoId: id, usuarioId: "operador", estadoAnterior: "recibido", estadoNuevo: "en_proceso", creadoEn: mismaFecha },
      { reclamoId: id, usuarioId: "operador", estadoAnterior: "en_proceso", estadoNuevo: "resuelto", creadoEn: mismaFecha },
    ]);

    const reclamoGestionado = await obtenerReclamoParaGestionar(id, operador.areaId);
    expect(reclamoGestionado?.historial.map((entrada) => entrada.estadoNuevo)).toStrictEqual(["en_proceso", "resuelto"]);
  });

  it("un operador no puede abrir un reclamo de otra área", async () => {
    const id = await crearReclamo({ categoriaId: bache });

    expect(await obtenerReclamoParaGestionar(id, operador.areaId)).toBeUndefined();
  });

  it("sin área, como la del administrador, abre los reclamos de cualquier área", async () => {
    const id = await crearReclamo({ categoriaId: bache });

    expect(await obtenerReclamoParaGestionar(id, undefined)).toMatchObject({ id, area: "Mantenimiento vial" });
  });

  it("un reclamo anulado no se abre, como tampoco aparece en la bandeja", async () => {
    const id = await crearReclamo({ categoriaId: alumbrado, estado: "anulado" });

    expect(await obtenerReclamoParaGestionar(id, operador.areaId)).toBeUndefined();
    expect(await obtenerReclamoParaGestionar(id, undefined)).toBeUndefined();
  });

  it("un reclamo que no existe no devuelve nada", async () => {
    expect(await obtenerReclamoParaGestionar(999_999, undefined)).toBeUndefined();
  });
});

describe("obtenerCategoriasDeLaBandeja", () => {
  it("con un área, devuelve sus categorías por nombre, también las dadas de baja", async () => {
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, semaforo));

    expect(await obtenerCategoriasDeLaBandeja(operador.areaId)).toStrictEqual([
      { id: alumbrado, nombre: "Alumbrado" },
      { id: semaforo, nombre: "Semáforo" },
    ]);
  });

  it("sin área, como la del administrador, devuelve las de todas las áreas", async () => {
    expect(await obtenerCategoriasDeLaBandeja(undefined)).toStrictEqual([
      { id: alumbrado, nombre: "Alumbrado" },
      { id: bache, nombre: "Bache" },
      { id: semaforo, nombre: "Semáforo" },
    ]);
  });
});

describe("obtenerNombreDelArea", () => {
  it("devuelve el nombre del área", async () => {
    expect(await obtenerNombreDelArea(operador.areaId)).toBe("Electromecánica");
  });

  it("si el área no existe, no devuelve nada", async () => {
    expect(await obtenerNombreDelArea(999_999)).toBeUndefined();
  });
});

describe("obtenerCategoriasParaAdministrar", () => {
  it("trae todas, también las dadas de baja, con el área que las atiende, en el orden en que se crearon", async () => {
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, semaforo));

    expect(await obtenerCategoriasParaAdministrar()).toStrictEqual([
      { id: alumbrado, nombre: "Alumbrado", areaId: electromecanica, area: "Electromecánica", activa: true },
      { id: semaforo, nombre: "Semáforo", areaId: electromecanica, area: "Electromecánica", activa: false },
      { id: bache, nombre: "Bache", areaId: vial, area: "Mantenimiento vial", activa: true },
    ]);
  });
});

describe("obtenerCategoria", () => {
  it("trae una categoría, y undefined si no existe", async () => {
    expect(await obtenerCategoria(bache)).toStrictEqual({
      id: bache,
      nombre: "Bache",
      areaId: vial,
      area: "Mantenimiento vial",
      activa: true,
    });
    expect(await obtenerCategoria(999)).toBeUndefined();
  });
});

describe("obtenerAreasParaElegir", () => {
  it("trae las áreas activas ordenadas por nombre", async () => {
    const [{ id: ambiente }] = await db.insert(area).values({ nombre: "Ambiente" }).returning({ id: area.id });
    await db.insert(area).values({ nombre: "Arbolado", activa: false });

    expect(await obtenerAreasParaElegir()).toStrictEqual([
      { id: ambiente, nombre: "Ambiente" },
      { id: electromecanica, nombre: "Electromecánica" },
      { id: vial, nombre: "Mantenimiento vial" },
    ]);
  });

  it("al editar, también trae la que ya atiende la categoría aunque esté dada de baja", async () => {
    await db.update(area).set({ activa: false }).where(eq(area.id, vial));

    expect(await obtenerAreasParaElegir()).toStrictEqual([{ id: electromecanica, nombre: "Electromecánica" }]);
    expect(await obtenerAreasParaElegir(vial)).toStrictEqual([
      { id: electromecanica, nombre: "Electromecánica" },
      { id: vial, nombre: "Mantenimiento vial" },
    ]);
  });
});
