// Test de integración de las consultas del módulo `reclamos`, contra la base de tests real
// (`npm run test:int`).
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/shared/db";
import { cargarDatosIniciales } from "@/shared/db/datos-iniciales";
import { adhesion, area, categoria, historialEstado, reclamo, reclamoFoto, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import { obtenerCategoriasParaReclamar, obtenerMiReclamo, obtenerMisReclamos } from "./queries";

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

describe("obtenerMisReclamos", () => {
  const PLAZA = { x: -66.8558, y: -29.4131 };
  let bache: number;
  let poda: number;

  beforeEach(async () => {
    await cargarDatosIniciales(db);
    const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
    bache = categorias.find((c) => c.nombre === "Bache")!.id;
    poda = categorias.find((c) => c.nombre === "Poda")!.id;
    await db.insert(usuario).values([
      { id: "vecina", nombre: "Vecina", email: "vecina@ejemplo.com" },
      { id: "vecino", nombre: "Vecino", email: "vecino@ejemplo.com" },
    ]);
  });

  async function crear(usuarioId: string, categoriaId: number, estado: "recibido" | "en_proceso" | "resuelto" | "rechazado" | "anulado", creadoEn: string) {
    const [{ id }] = await db
      .insert(reclamo)
      .values({ usuarioId, categoriaId, ubicacion: PLAZA, estado, creadoEn: new Date(creadoEn) })
      .returning({ id: reclamo.id });
    return id;
  }

  it("devuelve solo los reclamos de ese vecino, del más nuevo al más viejo, con su categoría, estado y fecha", async () => {
    const viejo = await crear("vecina", poda, "resuelto", "2026-02-11T12:00:00Z");
    const nuevo = await crear("vecina", bache, "recibido", "2026-03-12T12:00:00Z");
    await crear("vecino", bache, "recibido", "2026-03-13T12:00:00Z");

    expect(await obtenerMisReclamos("vecina")).toStrictEqual([
      { id: nuevo, categoria: "Bache", estado: "recibido", creadoEn: new Date("2026-03-12T12:00:00Z"), foto: null },
      { id: viejo, categoria: "Poda", estado: "resuelto", creadoEn: new Date("2026-02-11T12:00:00Z"), foto: null },
    ]);
  });

  it("incluye los reclamos en todos los estados, también los anulados y rechazados", async () => {
    for (const [i, estado] of (["recibido", "en_proceso", "resuelto", "rechazado", "anulado"] as const).entries()) {
      await crear("vecina", bache, estado, `2026-03-0${i + 1}T12:00:00Z`);
    }

    const estados = (await obtenerMisReclamos("vecina")).map((r) => r.estado);

    expect(estados).toEqual(["anulado", "rechazado", "resuelto", "en_proceso", "recibido"]);
  });

  it("trae la primera foto que eligió el vecino, para la miniatura", async () => {
    const id = await crear("vecina", bache, "recibido", "2026-03-12T12:00:00Z");
    await db.insert(reclamoFoto).values([
      { reclamoId: id, url: "https://fotos/primera.jpg" },
      { reclamoId: id, url: "https://fotos/segunda.jpg" },
    ]);

    const [mio] = await obtenerMisReclamos("vecina");

    expect(mio.foto).toBe("https://fotos/primera.jpg");
  });

  it("con dos reclamos de la misma hora, muestra primero el último que se creó", async () => {
    const primero = await crear("vecina", bache, "recibido", "2026-03-12T12:00:00Z");
    const segundo = await crear("vecina", poda, "recibido", "2026-03-12T12:00:00Z");

    expect((await obtenerMisReclamos("vecina")).map((r) => r.id)).toEqual([segundo, primero]);
  });

  it("sin reclamos devuelve una lista vacía", async () => {
    await crear("vecino", bache, "recibido", "2026-03-12T12:00:00Z");

    expect(await obtenerMisReclamos("vecina")).toEqual([]);
  });
});

describe("obtenerMiReclamo", () => {
  const PLAZA = { x: -66.8558, y: -29.4131 };
  let bache: number;

  beforeEach(async () => {
    await cargarDatosIniciales(db);
    const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
    bache = categorias.find((c) => c.nombre === "Bache")!.id;
    await db.insert(usuario).values([
      { id: "vecina", nombre: "Vecina", email: "vecina@ejemplo.com" },
      { id: "vecino", nombre: "Vecino", email: "vecino@ejemplo.com" },
      { id: "otra", nombre: "Otra", email: "otra@ejemplo.com" },
    ]);
  });

  async function crear(
    usuarioId: string,
    datos: Partial<Pick<typeof reclamo.$inferInsert, "estado" | "direccion" | "descripcion">> = {},
  ) {
    const [{ id }] = await db
      .insert(reclamo)
      .values({ usuarioId, categoriaId: bache, ubicacion: PLAZA, creadoEn: new Date("2026-03-12T13:41:00Z"), ...datos })
      .returning({ id: reclamo.id });
    return id;
  }

  it("devuelve los datos, las fotos en orden, las adhesiones y el historial del más viejo al más nuevo", async () => {
    const id = await crear("vecina", {
      estado: "en_proceso",
      direccion: "Calle Flor del Aire 450",
      descripcion: "Un pozo grande",
    });
    await db.insert(reclamoFoto).values([
      { reclamoId: id, url: "https://fotos/primera.jpg" },
      { reclamoId: id, url: "https://fotos/segunda.jpg" },
    ]);
    await db.insert(adhesion).values([
      { reclamoId: id, usuarioId: "vecino" },
      { reclamoId: id, usuarioId: "otra" },
    ]);
    // Se cargan al revés, para comprobar que se ordenan por fecha.
    await db.insert(historialEstado).values([
      {
        reclamoId: id,
        usuarioId: "otra",
        estadoAnterior: "recibido",
        estadoNuevo: "en_proceso",
        observacion: "Se asignó cuadrilla",
        creadoEn: new Date("2026-03-13T12:12:00Z"),
      },
      { reclamoId: id, usuarioId: "vecina", estadoNuevo: "recibido", creadoEn: new Date("2026-03-12T13:41:00Z") },
    ]);

    expect(await obtenerMiReclamo(id, "vecina")).toStrictEqual({
      id,
      categoria: "Bache",
      estado: "en_proceso",
      direccion: "Calle Flor del Aire 450",
      descripcion: "Un pozo grande",
      creadoEn: new Date("2026-03-12T13:41:00Z"),
      fotos: ["https://fotos/primera.jpg", "https://fotos/segunda.jpg"],
      adhesiones: 2,
      historial: [
        { estadoNuevo: "recibido", observacion: null, creadoEn: new Date("2026-03-12T13:41:00Z") },
        { estadoNuevo: "en_proceso", observacion: "Se asignó cuadrilla", creadoEn: new Date("2026-03-13T12:12:00Z") },
      ],
    });
  });

  it("con dos cambios a la misma hora, los ordena en el orden en que se hicieron", async () => {
    const id = await crear("vecina", { estado: "anulado" });
    const mismaHora = new Date("2026-03-12T13:41:00Z");
    await db.insert(historialEstado).values({ reclamoId: id, usuarioId: "vecina", estadoNuevo: "recibido", creadoEn: mismaHora });
    await db
      .insert(historialEstado)
      .values({ reclamoId: id, usuarioId: "vecina", estadoAnterior: "recibido", estadoNuevo: "anulado", creadoEn: mismaHora });

    const mio = await obtenerMiReclamo(id, "vecina");

    expect(mio?.historial.map((entrada) => entrada.estadoNuevo)).toEqual(["recibido", "anulado"]);
  });

  it("abre un reclamo anulado, a diferencia del detalle público", async () => {
    const id = await crear("vecina", { estado: "anulado" });

    expect((await obtenerMiReclamo(id, "vecina"))?.estado).toBe("anulado");
  });

  it("sin fotos, adhesiones ni historial, devuelve listas vacías y cero", async () => {
    const id = await crear("vecina");

    expect(await obtenerMiReclamo(id, "vecina")).toMatchObject({
      direccion: null,
      descripcion: null,
      fotos: [],
      adhesiones: 0,
      historial: [],
    });
  });

  it("no devuelve el reclamo de otro vecino", async () => {
    const id = await crear("vecino");

    expect(await obtenerMiReclamo(id, "vecina")).toBeUndefined();
  });

  it("no devuelve un reclamo que no existe", async () => {
    expect(await obtenerMiReclamo(999_999, "vecina")).toBeUndefined();
  });
});
