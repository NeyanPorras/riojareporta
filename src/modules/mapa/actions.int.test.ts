// Test de integración de las acciones del módulo: la adhesión (M6) y la búsqueda del reclamo cercano (M9), contra la base de tests real
// (`npm run test:int`). La sesión se crea en la base y se manda en la cookie firmada, como en
// `shared/auth/requerir.int.test.ts`, así se prueba también el control de rol de la acción.
import { serializeSignedCookie } from "better-call";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { adhesion, area, categoria, reclamo, usuario, type EstadoReclamo, type Rol } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";

const CLAVE = "clave-solo-para-tests";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

// `headers()` de Next.js solo funciona dentro de un pedido: se reemplaza por los encabezados del
// pedido simulado. `revalidatePath()` también necesita a Next.js: se registra a qué ruta se llamó.
let cookieDelPedido = "";
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cookieDelPedido ? { cookie: cookieDelPedido } : {}),
}));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (ruta: string) => revalidatePath(ruta) }));

// La consulta real, envuelta para que un test pueda simular la carrera de dos toques seguidos.
vi.mock("./queries", async (original) => {
  const real = await original<typeof import("./queries")>();
  return { ...real, obtenerSituacionDeAdhesion: vi.fn(real.obtenerSituacionDeAdhesion) };
});
const consultas = await import("./queries");

let auth: typeof import("@/shared/auth").auth;
let adherirAReclamo: typeof import("./actions").adherirAReclamo;
let buscarReclamoCercano: typeof import("./actions").buscarReclamoCercano;
beforeAll(async () => {
  ({ auth } = await import("@/shared/auth"));
  ({ adherirAReclamo, buscarReclamoCercano } = await import("./actions"));
});

let bache: number;
let autora: string;

beforeEach(async () => {
  await limpiarBase();
  cookieDelPedido = "";
  revalidatePath.mockClear();
  const [vial] = await db.insert(area).values({ nombre: "Mantenimiento vial" }).returning();
  [{ id: bache }] = await db
    .insert(categoria)
    .values({ nombre: "Bache", areaId: vial.id })
    .returning({ id: categoria.id });
  [{ id: autora }] = await db
    .insert(usuario)
    .values({ id: "autora", nombre: "Autora del reclamo", email: "autora@ejemplo.com" })
    .returning({ id: usuario.id });
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol): Promise<string> {
  const { internalAdapter } = await auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: `Usuario ${rol}`, email: `${rol}@ejemplo.com`, emailVerified: true },
    { method: "email-password" },
  );
  let areaId: number | null = null;
  if (rol === "operador") {
    [{ id: areaId }] = await db.insert(area).values({ nombre: "Alumbrado" }).returning({ id: area.id });
  }
  await db.update(usuario).set({ rol, areaId }).where(eq(usuario.id, nuevo.id));
  await entrarConLaSesionDe(nuevo.id);
  return nuevo.id;
}

async function entrarConLaSesionDe(usuarioId: string) {
  const { internalAdapter } = await auth.$context;
  const nuevaSesion = await internalAdapter.createSession(usuarioId);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
}

function crearReclamo(estado: EstadoReclamo = "recibido") {
  return db
    .insert(reclamo)
    .values({ usuarioId: autora, categoriaId: bache, ubicacion: { x: -66.8558, y: -29.4131 }, descripcion: "Pozo", estado })
    .returning({ id: reclamo.id })
    .then(([fila]) => fila.id);
}

const adhesionesDe = (reclamoId: number) =>
  db.select({ usuarioId: adhesion.usuarioId }).from(adhesion).where(eq(adhesion.reclamoId, reclamoId));

describe("adherirAReclamo", () => {
  it("un vecino adhiere a un reclamo ajeno: queda la adhesión y se actualiza el detalle", async () => {
    const id = await crearReclamo();
    const vecino = await ingresarComo("vecino");

    expect(await adherirAReclamo(id)).toStrictEqual({ ok: true });

    expect(await adhesionesDe(id)).toStrictEqual([{ usuarioId: vecino }]);
    expect(revalidatePath).toHaveBeenCalledWith(`/reclamos/${id}`);
  });

  it("la adhesión de otro vecino no le impide adherir", async () => {
    const id = await crearReclamo();
    await ingresarComo("vecino");
    await adherirAReclamo(id);
    await db
      .insert(usuario)
      .values({ id: "segunda", nombre: "Segunda vecina", email: "segunda@ejemplo.com", rol: "vecino" });
    await entrarConLaSesionDe("segunda");

    expect(await adherirAReclamo(id)).toStrictEqual({ ok: true });
    expect(await adhesionesDe(id)).toHaveLength(2);
  });

  it("rechaza una segunda adhesión del mismo vecino, y sigue habiendo una sola", async () => {
    const id = await crearReclamo();
    const vecino = await ingresarComo("vecino");
    await adherirAReclamo(id);

    expect(await adherirAReclamo(id)).toStrictEqual({ ok: false, mensaje: "Ya adheriste a este reclamo." });

    expect(await adhesionesDe(id)).toStrictEqual([{ usuarioId: vecino }]);
  });

  it("si dos toques seguidos pasan el control a la vez, la base guarda una sola adhesión", async () => {
    const id = await crearReclamo();
    const vecino = await ingresarComo("vecino");
    await adherirAReclamo(id);
    // El segundo pedido leyó la situación antes de que se guardara la primera adhesión.
    vi.mocked(consultas.obtenerSituacionDeAdhesion).mockResolvedValueOnce({
      estado: "recibido",
      esAutor: false,
      yaAdhirio: false,
    });

    expect(await adherirAReclamo(id)).toStrictEqual({ ok: false, mensaje: "Ya adheriste a este reclamo." });

    expect(await adhesionesDe(id)).toStrictEqual([{ usuarioId: vecino }]);
  });

  it("no deja adherir al propio reclamo", async () => {
    const id = await crearReclamo();
    await db.update(usuario).set({ rol: "vecino" }).where(eq(usuario.id, autora));
    await entrarConLaSesionDe(autora);

    expect(await adherirAReclamo(id)).toStrictEqual({ ok: false, mensaje: "No podés adherir a tu propio reclamo." });
    expect(await adhesionesDe(id)).toStrictEqual([]);
  });

  it("no deja adherir a un reclamo resuelto", async () => {
    const id = await crearReclamo("resuelto");
    await ingresarComo("vecino");

    expect(await adherirAReclamo(id)).toStrictEqual({
      ok: false,
      mensaje: "Solo se puede adherir a un reclamo recibido o en proceso.",
    });
    expect(await adhesionesDe(id)).toStrictEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("avisa si el reclamo no existe", async () => {
    await ingresarComo("vecino");

    for (const id of [999, 0, -1, 1.5, Number.NaN, 2_147_483_648]) {
      expect(await adherirAReclamo(id)).toStrictEqual({ ok: false, mensaje: "Ese reclamo no existe." });
    }
  });

  it.each(["operador", "administrador"] as const)("un %s no puede adherir", async (rol) => {
    const id = await crearReclamo();
    await ingresarComo(rol);

    await expect(adherirAReclamo(id)).rejects.toThrow("No tenés permiso para hacer esto.");
    expect(await adhesionesDe(id)).toStrictEqual([]);
  });
});

describe("buscarReclamoCercano (M9)", () => {
  // `crearReclamo` los pone en la plaza 25 de Mayo.
  const plaza = { latitud: -29.4131, longitud: -66.8558 };
  // Unos 20 m al norte de la plaza: 0,00018 grados de latitud son unos 20 m.
  const cerca = { latitud: -29.4131 + 0.00018, longitud: -66.8558 };

  it("al vecino le devuelve el reclamo más cercano de la misma categoría, con la distancia", async () => {
    const id = await crearReclamo();
    await ingresarComo("vecino");

    const encontrado = await buscarReclamoCercano({ ubicacion: cerca, categoriaId: bache });

    expect(encontrado).toStrictEqual({ id, distancia: expect.any(Number) });
    expect(encontrado?.distancia).toBeCloseTo(20, 0);
  });

  it("si hay varios, devuelve el más cercano", async () => {
    await db.insert(reclamo).values({
      usuarioId: autora,
      categoriaId: bache,
      ubicacion: { x: cerca.longitud, y: cerca.latitud + 0.00009 },
    });
    const masCerca = await crearReclamo();
    await ingresarComo("vecino");

    expect(await buscarReclamoCercano({ ubicacion: plaza, categoriaId: bache })).toMatchObject({ id: masCerca });
  });

  // Al vecino no se le ofrece "Ver y adherir" a su propio reclamo: no puede adherir a él (#162).
  it("si el único reclamo cercano es del mismo vecino, no devuelve nada", async () => {
    const vecino = await ingresarComo("vecino");
    await db.insert(reclamo).values({ usuarioId: vecino, categoriaId: bache, ubicacion: { x: plaza.longitud, y: plaza.latitud } });

    expect(await buscarReclamoCercano({ ubicacion: cerca, categoriaId: bache })).toBeUndefined();
  });

  it("si hay uno propio más cerca y otro de otra persona, devuelve el de la otra persona", async () => {
    const vecino = await ingresarComo("vecino");
    // El propio está justo donde consulta; el de la autora, unos 20 m más lejos.
    await db.insert(reclamo).values({ usuarioId: vecino, categoriaId: bache, ubicacion: { x: cerca.longitud, y: cerca.latitud } });
    const ajeno = await crearReclamo();

    expect(await buscarReclamoCercano({ ubicacion: cerca, categoriaId: bache })).toMatchObject({ id: ajeno });
  });

  it("sin reclamos cerca, o de otra categoría, no devuelve nada", async () => {
    await crearReclamo();
    const [{ id: otraCategoria }] = await db
      .insert(categoria)
      .values({ nombre: "Alumbrado", areaId: (await db.select().from(area))[0].id })
      .returning({ id: categoria.id });
    await ingresarComo("vecino");

    expect(await buscarReclamoCercano({ ubicacion: plaza, categoriaId: otraCategoria })).toBeUndefined();
    expect(
      await buscarReclamoCercano({ ubicacion: { latitud: -29.42, longitud: -66.8558 }, categoriaId: bache }),
    ).toBeUndefined();
  });

  it("con datos que no son una ubicación y una categoría válidas, no consulta y no devuelve nada", async () => {
    await crearReclamo();
    await ingresarComo("vecino");

    for (const consulta of [
      { ubicacion: { latitud: 200, longitud: -66.8558 }, categoriaId: bache },
      { ubicacion: plaza, categoriaId: -1 },
      { ubicacion: plaza },
    ]) {
      // Llega desde el navegador: puede traer cualquier cosa aunque TypeScript diga otra.
      expect(await buscarReclamoCercano(consulta as never)).toBeUndefined();
    }
  });

  it("solo la usan los vecinos: a otro rol la corta con AccesoDenegado", async () => {
    await crearReclamo();
    await ingresarComo("operador");

    await expect(buscarReclamoCercano({ ubicacion: plaza, categoriaId: bache })).rejects.toThrow(
      "No tenés permiso para hacer esto.",
    );
  });

  it("sin sesión, envía al ingreso", async () => {
    await expect(buscarReclamoCercano({ ubicacion: plaza, categoriaId: bache })).rejects.toEqual(
      expect.objectContaining({ digest: expect.stringContaining(";/ingreso;") }),
    );
  });
});
