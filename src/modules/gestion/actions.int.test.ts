// Tests de integración de las acciones de categorías (G8) y áreas (G9), contra la base de tests real
// (`npm run test:int`). Las sesiones se crean en la base y van en la cookie firmada, como en
// `src/shared/auth/requerir.int.test.ts`, así se prueba también que solo un administrador puede usarlas.
import { serializeSignedCookie } from "better-call";
import { asc, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { db } from "@/shared/db";
import { area, categoria, reclamo, usuario, type Rol } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";

const CLAVE = "clave-solo-para-tests";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

// `headers()` de Next.js solo funciona dentro de un pedido: se reemplaza por los del pedido simulado.
let cookieDelPedido = "";
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cookieDelPedido ? { cookie: cookieDelPedido } : {}),
}));
// `refresh()` vuelve a dibujar la pantalla, y fuera de un pedido falla: acá solo se cuenta.
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh }));

let auth: typeof import("@/shared/auth");
let acciones: typeof import("./actions");
beforeAll(async () => {
  auth = await import("@/shared/auth");
  acciones = await import("./actions");
});

let vial: number;
let ambiente: number;
let bache: number;

beforeEach(async () => {
  await limpiarBase();
  cookieDelPedido = "";
  refresh.mockClear();
  [{ id: vial }, { id: ambiente }] = await db
    .insert(area)
    .values([{ nombre: "Mantenimiento vial" }, { nombre: "Secretaría de Ambiente" }])
    .returning({ id: area.id });
  [{ id: bache }] = await db.insert(categoria).values({ nombre: "Bache", areaId: vial }).returning({ id: categoria.id });
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol) {
  const { internalAdapter } = await auth.auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: `Usuario ${rol}`, email: `${rol}@ejemplo.com`, emailVerified: true },
    { method: "email-password" },
  );
  // Todo operador tiene un área (restricción de la base).
  await db.update(usuario).set({ rol, areaId: rol === "operador" ? vial : null }).where(eq(usuario.id, nuevo.id));
  const sesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", sesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
}

function formulario(nombre: string, areaId: number | string) {
  const datos = new FormData();
  datos.set("nombre", nombre);
  datos.set("areaId", String(areaId));
  return datos;
}

const categorias = () =>
  db
    .select({ nombre: categoria.nombre, areaId: categoria.areaId, activa: categoria.activa })
    .from(categoria)
    .orderBy(asc(categoria.id));

// `redirect()` de Next.js corta lanzando un error cuyo `digest` lleva el destino.
const redireccionA = (ruta: string) => expect.objectContaining({ digest: expect.stringContaining(`;${ruta};`) });

describe("solo un administrador", () => {
  it.each(["vecino", "operador"] as const)("un %s no puede crear, editar ni dar de baja", async (rol) => {
    await ingresarComo(rol);

    await expect(acciones.crearCategoria({}, formulario("Semáforo", vial))).rejects.toBeInstanceOf(auth.AccesoDenegado);
    await expect(acciones.editarCategoria(bache, {}, formulario("Pozo", vial))).rejects.toBeInstanceOf(
      auth.AccesoDenegado,
    );
    await expect(acciones.darDeBajaCategoria(bache)).rejects.toBeInstanceOf(auth.AccesoDenegado);
    await expect(acciones.darDeAltaCategoria(bache)).rejects.toBeInstanceOf(auth.AccesoDenegado);

    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
  });

  it("sin sesión, lleva al ingreso y no cambia nada", async () => {
    await expect(acciones.crearCategoria({}, formulario("Semáforo", vial))).rejects.toEqual(redireccionA("/ingreso"));
    await expect(acciones.darDeBajaCategoria(bache)).rejects.toEqual(redireccionA("/ingreso"));

    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
  });
});

describe("crearCategoria", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("guarda la categoría activa, sin espacios de más, y vuelve a la tabla", async () => {
    await expect(acciones.crearCategoria({}, formulario("  Semáforo  roto ", ambiente))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );

    expect(await categorias()).toEqual([
      { nombre: "Bache", areaId: vial, activa: true },
      { nombre: "Semáforo roto", areaId: ambiente, activa: true },
    ]);
  });

  it("si el formulario no está bien, devuelve los errores y lo que se había escrito", async () => {
    expect(await acciones.crearCategoria({}, formulario("   ", ""))).toEqual({
      errores: { nombre: "Escribí el nombre de la categoría.", areaId: "Elegí el área que atiende la categoría." },
      valores: { nombre: "   ", areaId: "" },
    });
    expect(await categorias()).toHaveLength(1);
  });

  it("no admite otra categoría con el mismo nombre, aunque cambien las mayúsculas", async () => {
    expect(await acciones.crearCategoria({}, formulario("BACHE", ambiente))).toEqual({
      errores: { nombre: "Ya hay una categoría con ese nombre." },
      valores: { nombre: "BACHE", areaId: String(ambiente) },
    });
    expect(await categorias()).toHaveLength(1);
  });

  it("no admite un área que no existe ni una dada de baja", async () => {
    await db.update(area).set({ activa: false }).where(eq(area.id, ambiente));
    const error = { areaId: "Esa área ya no está disponible. Elegí otra." };

    expect(await acciones.crearCategoria({}, formulario("Semáforo", 999))).toMatchObject({ errores: error });
    expect(await acciones.crearCategoria({}, formulario("Semáforo", ambiente))).toMatchObject({ errores: error });
    expect(await categorias()).toHaveLength(1);
  });
});

describe("editarCategoria", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("cambia el nombre y el área, y los reclamos que ya tiene pasan a la nueva área", async () => {
    const [{ id: vecino }] = await db
      .insert(usuario)
      .values({ id: "vecino-1", nombre: "Vecina", email: "vecina@ejemplo.com" })
      .returning({ id: usuario.id });
    await db.insert(reclamo).values({ usuarioId: vecino, categoriaId: bache, ubicacion: { x: -66.85, y: -29.41 } });

    await expect(acciones.editarCategoria(bache, {}, formulario("Pozo en la calle", ambiente))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );

    expect(await categorias()).toEqual([{ nombre: "Pozo en la calle", areaId: ambiente, activa: true }]);
    // La bandeja sigue a la categoría: el reclamo no se toca y ahora es del área nueva.
    const [{ areaDelReclamo }] = await db
      .select({ areaDelReclamo: categoria.areaId })
      .from(reclamo)
      .innerJoin(categoria, eq(categoria.id, reclamo.categoriaId));
    expect(areaDelReclamo).toBe(ambiente);
  });

  it("puede guardar el mismo nombre con otras mayúsculas", async () => {
    await expect(acciones.editarCategoria(bache, {}, formulario("BACHE", vial))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );
    expect(await categorias()).toEqual([{ nombre: "BACHE", areaId: vial, activa: true }]);
  });

  it("no puede tomar el nombre de otra categoría", async () => {
    await db.insert(categoria).values({ nombre: "Basural", areaId: ambiente });

    expect(await acciones.editarCategoria(bache, {}, formulario("basural", vial))).toMatchObject({
      errores: { nombre: "Ya hay una categoría con ese nombre." },
    });
    expect((await categorias())[0].nombre).toBe("Bache");
  });

  it("puede dejar el área que ya tenía aunque esté dada de baja, pero no pasarse a otra dada de baja", async () => {
    await db.update(area).set({ activa: false });

    await expect(acciones.editarCategoria(bache, {}, formulario("Bache grande", vial))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );
    expect(await acciones.editarCategoria(bache, {}, formulario("Bache grande", ambiente))).toMatchObject({
      errores: { areaId: "Esa área ya no está disponible. Elegí otra." },
    });
    expect(await categorias()).toEqual([{ nombre: "Bache grande", areaId: vial, activa: true }]);
  });

  it("si la categoría no existe, vuelve a la tabla sin crear nada", async () => {
    await expect(acciones.editarCategoria(999, {}, formulario("Semáforo", vial))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );
    expect(await categorias()).toHaveLength(1);
  });
});

describe("darDeBajaCategoria y darDeAltaCategoria", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("la baja no borra la categoría ni sus reclamos, y el alta la vuelve a activar", async () => {
    await db.insert(usuario).values({ id: "vecino-1", nombre: "Vecina", email: "vecina@ejemplo.com" });
    await db.insert(reclamo).values({ usuarioId: "vecino-1", categoriaId: bache, ubicacion: { x: -66.85, y: -29.41 } });

    await acciones.darDeBajaCategoria(bache);
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: false }]);
    expect(await db.select({ id: reclamo.id }).from(reclamo)).toHaveLength(1);

    await acciones.darDeAltaCategoria(bache);
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
    // Cada cambio vuelve a dibujar la tabla.
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("no da de alta una categoría cuya área está dada de baja, hasta pasarla a otra área (G9)", async () => {
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, bache));
    await db.update(area).set({ activa: false }).where(eq(area.id, vial));

    await acciones.darDeAltaCategoria(bache);
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: false }]);
    // La tabla se vuelve a dibujar igual, así muestra por qué no cambió.
    expect(refresh).toHaveBeenCalledTimes(1);

    await expect(acciones.editarCategoria(bache, {}, formulario("Bache", ambiente))).rejects.toEqual(
      redireccionA("/administracion/categorias"),
    );
    await acciones.darDeAltaCategoria(bache);
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: ambiente, activa: true }]);
  });
});

function formularioDeArea(nombre: string) {
  const datos = new FormData();
  datos.set("nombre", nombre);
  return datos;
}

const areas = () =>
  db.select({ nombre: area.nombre, activa: area.activa }).from(area).orderBy(asc(area.id));

const AREAS_DEL_INICIO = [
  { nombre: "Mantenimiento vial", activa: true },
  { nombre: "Secretaría de Ambiente", activa: true },
];

describe("áreas: solo un administrador (G9)", () => {
  it.each(["vecino", "operador"] as const)("un %s no puede crear, editar ni dar de baja", async (rol) => {
    await ingresarComo(rol);

    await expect(acciones.crearArea({}, formularioDeArea("Tránsito"))).rejects.toBeInstanceOf(auth.AccesoDenegado);
    await expect(acciones.editarArea(ambiente, {}, formularioDeArea("Ambiente"))).rejects.toBeInstanceOf(
      auth.AccesoDenegado,
    );
    await expect(acciones.darDeBajaArea(ambiente)).rejects.toBeInstanceOf(auth.AccesoDenegado);
    await expect(acciones.darDeAltaArea(ambiente)).rejects.toBeInstanceOf(auth.AccesoDenegado);

    expect(await areas()).toEqual(AREAS_DEL_INICIO);
  });

  it("sin sesión, lleva al ingreso y no cambia nada", async () => {
    await expect(acciones.crearArea({}, formularioDeArea("Tránsito"))).rejects.toEqual(redireccionA("/ingreso"));
    await expect(acciones.darDeBajaArea(ambiente)).rejects.toEqual(redireccionA("/ingreso"));

    expect(await areas()).toEqual(AREAS_DEL_INICIO);
  });
});

describe("crearArea", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("guarda el área activa, sin espacios de más, y vuelve a la tabla", async () => {
    await expect(acciones.crearArea({}, formularioDeArea("  Dirección   de Tránsito "))).rejects.toEqual(
      redireccionA("/administracion/areas"),
    );

    expect(await areas()).toEqual([...AREAS_DEL_INICIO, { nombre: "Dirección de Tránsito", activa: true }]);
  });

  it("si el nombre no está bien, devuelve el error y lo que se había escrito", async () => {
    expect(await acciones.crearArea({}, formularioDeArea("   "))).toEqual({
      errores: { nombre: "Escribí el nombre del área." },
      valores: { nombre: "   " },
    });
    expect(await areas()).toEqual(AREAS_DEL_INICIO);
  });

  it("no admite otra área con el mismo nombre, aunque cambien las mayúsculas", async () => {
    expect(await acciones.crearArea({}, formularioDeArea("MANTENIMIENTO VIAL"))).toEqual({
      errores: { nombre: "Ya hay un área con ese nombre." },
      valores: { nombre: "MANTENIMIENTO VIAL" },
    });
    expect(await areas()).toEqual(AREAS_DEL_INICIO);
  });
});

describe("editarArea", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("cambia el nombre, y sus categorías y operadores siguen en ella", async () => {
    await db
      .insert(usuario)
      .values({ id: "operador-1", nombre: "Operador", email: "operador@ejemplo.com", rol: "operador", areaId: vial });

    await expect(acciones.editarArea(vial, {}, formularioDeArea("Obras viales"))).rejects.toEqual(
      redireccionA("/administracion/areas"),
    );

    expect(await areas()).toEqual([
      { nombre: "Obras viales", activa: true },
      { nombre: "Secretaría de Ambiente", activa: true },
    ]);
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
    expect(await db.select({ areaId: usuario.areaId }).from(usuario).where(eq(usuario.rol, "operador"))).toEqual([
      { areaId: vial },
    ]);
  });

  it("puede guardar el mismo nombre con otras mayúsculas, pero no el de otra área", async () => {
    expect(await acciones.editarArea(vial, {}, formularioDeArea("secretaría de ambiente"))).toMatchObject({
      errores: { nombre: "Ya hay un área con ese nombre." },
    });
    await expect(acciones.editarArea(vial, {}, formularioDeArea("MANTENIMIENTO VIAL"))).rejects.toEqual(
      redireccionA("/administracion/areas"),
    );
    expect((await areas())[0].nombre).toBe("MANTENIMIENTO VIAL");
  });

  it("si el área no existe, vuelve a la tabla sin crear nada", async () => {
    for (const id of [999, Number.NaN]) {
      await expect(acciones.editarArea(id, {}, formularioDeArea("Tránsito"))).rejects.toEqual(
        redireccionA("/administracion/areas"),
      );
    }
    expect(await areas()).toEqual(AREAS_DEL_INICIO);
  });
});

describe("darDeBajaArea y darDeAltaArea", () => {
  beforeEach(() => ingresarComo("administrador"));

  it("la baja no borra el área, y el alta la vuelve a activar", async () => {
    await acciones.darDeBajaArea(ambiente);
    expect(await areas()).toEqual([AREAS_DEL_INICIO[0], { nombre: "Secretaría de Ambiente", activa: false }]);

    await acciones.darDeAltaArea(ambiente);
    expect(await areas()).toEqual(AREAS_DEL_INICIO);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("no da de baja un área que atiende categorías activas, sí cuando ya no atiende ninguna", async () => {
    await acciones.darDeBajaArea(vial);
    expect((await areas())[0]).toEqual({ nombre: "Mantenimiento vial", activa: true });

    await acciones.darDeBajaCategoria(bache);
    await acciones.darDeBajaArea(vial);
    expect((await areas())[0]).toEqual({ nombre: "Mantenimiento vial", activa: false });
    // Su categoría dada de baja sigue ahí, con sus reclamos.
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: false }]);
  });

  it("un área dada de baja ya no se puede elegir para una categoría nueva", async () => {
    await acciones.darDeBajaArea(ambiente);

    expect(await acciones.crearCategoria({}, formulario("Basural", ambiente))).toMatchObject({
      errores: { areaId: "Esa área ya no está disponible. Elegí otra." },
    });
  });
});

describe("dos administradores a la vez (G9)", () => {
  beforeEach(() => ingresarComo("administrador"));

  // Otro administrador, en otra conexión: empieza una transacción, hace sus cambios y la deja
  // abierta, trabando las filas que tocó, hasta que se llame a la función que devuelve. Si el test
  // falla antes, se termina igual al final, así no quedan filas trabadas para los tests siguientes.
  async function otroAdministradorSinTerminar(...sentencias: { text: string; values: unknown[] }[]) {
    const cliente = await db.$client.connect();
    await cliente.query("begin");
    for (const sentencia of sentencias) await cliente.query(sentencia);
    let terminada = false;
    const terminar = async () => {
      if (terminada) return;
      terminada = true;
      await cliente.query("commit");
      cliente.release();
    };
    onTestFinished(terminar);
    return terminar;
  }

  // La acción sigue esperando 300 ms después de empezar: está trabada por la otra transacción.
  const sigueEsperando = (accion: Promise<unknown>) =>
    Promise.race([
      accion.then(
        () => false,
        () => false,
      ),
      new Promise<boolean>((resolver) => setTimeout(() => resolver(true), 300)),
    ]);

  const trabarArea = (id: number) => ({ text: "select id from area where id = $1 for update", values: [id] });

  it("dar de alta una categoría espera a quien da de baja su área, y entonces no la activa", async () => {
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, bache));
    const terminar = await otroAdministradorSinTerminar(trabarArea(vial), {
      text: "update area set activa = false where id = $1",
      values: [vial],
    });

    const alta = acciones.darDeAltaCategoria(bache);
    expect(await sigueEsperando(alta)).toBe(true);
    await terminar();
    await alta;

    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: false }]);
  });

  it("dar de baja un área espera a quien da de alta una de sus categorías, y entonces no la da de baja", async () => {
    await db.update(categoria).set({ activa: false }).where(eq(categoria.id, bache));
    const terminar = await otroAdministradorSinTerminar(trabarArea(vial), {
      text: "update categoria set activa = true where id = $1",
      values: [bache],
    });

    const baja = acciones.darDeBajaArea(vial);
    expect(await sigueEsperando(baja)).toBe(true);
    await terminar();
    await baja;

    expect((await areas())[0]).toEqual({ nombre: "Mantenimiento vial", activa: true });
  });

  it("guardar una categoría espera a quien da de baja el área elegida, y entonces avisa que ya no está", async () => {
    const terminar = await otroAdministradorSinTerminar(trabarArea(ambiente), {
      text: "update area set activa = false where id = $1",
      values: [ambiente],
    });

    const alta = acciones.crearCategoria({}, formulario("Basural", ambiente));
    expect(await sigueEsperando(alta)).toBe(true);
    await terminar();

    expect(await alta).toMatchObject({ errores: { areaId: "Esa área ya no está disponible. Elegí otra." } });
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
  });
});
