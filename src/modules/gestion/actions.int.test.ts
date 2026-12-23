// Tests de integración de las acciones del cambio de estado (G7), de categorías (G8), de áreas (G9)
// y de operadores (G10),
// contra la base de tests real (`npm run test:int`). Las sesiones se crean en la base y van en la
// cookie firmada, como en `src/shared/auth/requerir.int.test.ts`, así se prueba también qué roles
// pueden usarlas.
import { serializeSignedCookie } from "better-call";
import { asc, eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { db } from "@/shared/db";
import { area, categoria, historialEstado, reclamo, usuario, type EstadoReclamo, type Rol } from "@/shared/db/schema";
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

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido. Devuelve su id.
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
  return nuevo.id;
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

  // El número llega del navegador. Uno que no entra en la columna del id (un `integer`, como mucho
  // 2.147.483.647) hacía fallar la consulta con un error de la base, como en `cambiarEstado` (#192, #204).
  it("con un número más grande que el que entra en la base, no hace nada, igual que con uno que no es entero", async () => {
    for (const id of [2_147_483_648, Number.MAX_SAFE_INTEGER]) {
      await acciones.darDeBajaCategoria(id);
      await acciones.darDeAltaCategoria(id);
      await expect(acciones.editarCategoria(id, {}, formulario("Semáforo", vial))).rejects.toEqual(
        redireccionA("/administracion/categorias"),
      );
    }
    expect(await categorias()).toEqual([{ nombre: "Bache", areaId: vial, activa: true }]);
    expect(refresh).not.toHaveBeenCalled();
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

  // Como con las categorías (#204): un número que no entra en la columna del id no llega a la base.
  it("con un número más grande que el que entra en la base, no hace nada, igual que con uno que no es entero", async () => {
    for (const id of [2_147_483_648, Number.MAX_SAFE_INTEGER]) {
      await acciones.darDeBajaArea(id);
      await acciones.darDeAltaArea(id);
      await expect(acciones.editarArea(id, {}, formularioDeArea("Tránsito"))).rejects.toEqual(
        redireccionA("/administracion/areas"),
      );
    }
    expect(await areas()).toEqual(AREAS_DEL_INICIO);
    expect(refresh).not.toHaveBeenCalled();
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

/** Si algún pedido a la base está esperando que otro suelte una fila. */
async function esperandoUnBloqueo(): Promise<boolean> {
  const filas = await db.execute<{ esperando: boolean }>(sql`select exists(select 1 from pg_locks where not granted) as esperando`);
  return filas.rows[0]?.esperando === true;
}

describe("operadores (G10)", () => {
  // Usuarios registrados por su cuenta, como lo hace Better Auth: todos empiezan como vecinos. Juana
  // entró con Google, así que su correo está verificado.
  beforeEach(async () => {
    await db.insert(usuario).values([
      { id: "juana", nombre: "Juana Pérez", email: "juana@ejemplo.com", emailVerificado: true },
      { id: "pedro", nombre: "Pedro Gómez", email: "pedro@ejemplo.com", rol: "operador", areaId: vial },
      { id: "jefa", nombre: "Jefa", email: "jefa@ejemplo.com", rol: "administrador" },
    ]);
  });

  const usuarios = () =>
    db
      .select({ id: usuario.id, rol: usuario.rol, areaId: usuario.areaId })
      .from(usuario)
      .where(sql`${usuario.id} in ('juana', 'pedro', 'jefa')`)
      .orderBy(asc(usuario.id));
  const AL_INICIO = () => [
    { id: "jefa", rol: "administrador", areaId: null },
    { id: "juana", rol: "vecino", areaId: null },
    { id: "pedro", rol: "operador", areaId: vial },
  ];

  function formularioDeOperador(datos: { correo?: string; areaId: number | string }) {
    const formulario = new FormData();
    if (datos.correo !== undefined) formulario.set("correo", datos.correo);
    formulario.set("areaId", String(datos.areaId));
    return formulario;
  }

  describe("solo un administrador", () => {
    it.each(["vecino", "operador"] as const)("un %s no puede dar de alta, editar ni dar de baja", async (rol) => {
      await ingresarComo(rol);

      await expect(
        acciones.crearOperador({}, formularioDeOperador({ correo: "juana@ejemplo.com", areaId: ambiente })),
      ).rejects.toBeInstanceOf(auth.AccesoDenegado);
      await expect(acciones.editarOperador("pedro", {}, formularioDeOperador({ areaId: ambiente }))).rejects.toBeInstanceOf(
        auth.AccesoDenegado,
      );
      await expect(acciones.darDeBajaOperador("pedro")).rejects.toBeInstanceOf(auth.AccesoDenegado);

      expect(await usuarios()).toEqual(AL_INICIO());
    });

    it("sin sesión, lleva al ingreso y no cambia nada", async () => {
      await expect(
        acciones.crearOperador({}, formularioDeOperador({ correo: "juana@ejemplo.com", areaId: ambiente })),
      ).rejects.toEqual(redireccionA("/ingreso"));
      await expect(acciones.darDeBajaOperador("pedro")).rejects.toEqual(redireccionA("/ingreso"));

      expect(await usuarios()).toEqual(AL_INICIO());
    });
  });

  describe("crearOperador", () => {
    beforeEach(() => ingresarComo("administrador"));

    it("convierte a un vecino en operador del área elegida, buscándolo por su correo, y vuelve a la tabla", async () => {
      await expect(
        acciones.crearOperador({}, formularioDeOperador({ correo: "  JUANA@ejemplo.com ", areaId: ambiente })),
      ).rejects.toEqual(redireccionA("/administracion/operadores"));

      expect(await usuarios()).toEqual([
        { id: "jefa", rol: "administrador", areaId: null },
        { id: "juana", rol: "operador", areaId: ambiente },
        { id: "pedro", rol: "operador", areaId: vial },
      ]);
    });

    it("si el formulario no está bien, devuelve los errores y lo que se había escrito", async () => {
      expect(await acciones.crearOperador({}, formularioDeOperador({ correo: "juana", areaId: "" }))).toEqual({
        errores: { correo: "Escribí un correo válido, como nombre@ejemplo.com.", areaId: "Elegí el área del operador." },
        valores: { correo: "juana", areaId: "" },
      });
      expect(await usuarios()).toEqual(AL_INICIO());
    });

    it.each([
      ["nadie se registró con ese correo", "nadie@ejemplo.com", "No hay ningún usuario registrado con ese correo. Tiene que entrar una vez a RiojaReporta antes de hacerlo operador."],
      ["ya es operador", "pedro@ejemplo.com", "Ese usuario ya es operador. Para cambiarle el área, usá Editar en la tabla."],
      ["es administrador", "jefa@ejemplo.com", "Ese usuario es administrador: no se puede hacer operador."],
    ])("no lo hace si %s", async (_caso, correo, error) => {
      expect(await acciones.crearOperador({}, formularioDeOperador({ correo, areaId: ambiente }))).toEqual({
        errores: { correo: error },
        valores: { correo, areaId: String(ambiente) },
      });
      expect(await usuarios()).toEqual(AL_INICIO());
    });

    it("no lo hace si el correo no está verificado: pudo registrarlo otra persona (#115)", async () => {
      // Se registró con correo y contraseña, y todavía no tocó el enlace que le llegó.
      await db.insert(usuario).values({ id: "luis", nombre: "Luis", email: "luis@ejemplo.com" });

      expect(await acciones.crearOperador({}, formularioDeOperador({ correo: "luis@ejemplo.com", areaId: ambiente }))).toEqual({
        errores: { correo: "Ese usuario no verificó su correo. Pedile que entre con su cuenta: ahí puede pedir el enlace para verificarlo." },
        valores: { correo: "luis@ejemplo.com", areaId: String(ambiente) },
      });
      const [luis] = await db.select({ rol: usuario.rol, areaId: usuario.areaId }).from(usuario).where(eq(usuario.id, "luis"));
      expect(luis).toEqual({ rol: "vecino", areaId: null });
    });

    it("no lo hace en un área dada de baja ni en una que no existe", async () => {
      await db.update(area).set({ activa: false }).where(eq(area.id, ambiente));

      for (const areaId of [ambiente, 999999]) {
        expect(
          await acciones.crearOperador({}, formularioDeOperador({ correo: "juana@ejemplo.com", areaId })),
        ).toEqual({
          errores: { areaId: "Esa área ya no está disponible. Elegí otra." },
          valores: { correo: "juana@ejemplo.com", areaId: String(areaId) },
        });
      }
      expect(await usuarios()).toEqual(AL_INICIO());
    });
  });

  describe("editarOperador", () => {
    beforeEach(() => ingresarComo("administrador"));

    it("le cambia el área y vuelve a la tabla", async () => {
      await expect(acciones.editarOperador("pedro", {}, formularioDeOperador({ areaId: ambiente }))).rejects.toEqual(
        redireccionA("/administracion/operadores"),
      );

      expect(await usuarios()).toContainEqual({ id: "pedro", rol: "operador", areaId: ambiente });
    });

    it("puede dejarle su área aunque esté dada de baja, pero no pasarlo a otra dada de baja", async () => {
      await db.update(area).set({ activa: false }).where(sql`${area.id} in (${vial}, ${ambiente})`);

      await expect(acciones.editarOperador("pedro", {}, formularioDeOperador({ areaId: vial }))).rejects.toEqual(
        redireccionA("/administracion/operadores"),
      );
      expect(await acciones.editarOperador("pedro", {}, formularioDeOperador({ areaId: ambiente }))).toEqual({
        errores: { areaId: "Esa área ya no está disponible. Elegí otra." },
        valores: { correo: "", areaId: String(ambiente) },
      });
      expect(await usuarios()).toEqual(AL_INICIO());
    });

    it("si no eligió un área, devuelve el error", async () => {
      expect(await acciones.editarOperador("pedro", {}, formularioDeOperador({ areaId: "" }))).toEqual({
        errores: { areaId: "Elegí el área del operador." },
        valores: { correo: "", areaId: "" },
      });
    });

    it.each(["juana", "jefa", "no-existe"])("con un usuario que no es operador (%s), vuelve a la tabla sin cambiar nada", async (id) => {
      await expect(acciones.editarOperador(id, {}, formularioDeOperador({ areaId: ambiente }))).rejects.toEqual(
        redireccionA("/administracion/operadores"),
      );
      expect(await usuarios()).toEqual(AL_INICIO());
    });
  });

  describe("darDeBajaOperador", () => {
    beforeEach(() => ingresarComo("administrador"));

    it("lo vuelve vecino, sin área, y lo que anotó en el historial queda", async () => {
      const [{ id: reclamoId }] = await db
        .insert(reclamo)
        .values({ usuarioId: "juana", categoriaId: bache, ubicacion: { x: -66.85, y: -29.41 }, descripcion: "Pozo" })
        .returning({ id: reclamo.id });
      await db
        .insert(historialEstado)
        .values({ reclamoId, usuarioId: "pedro", estadoAnterior: "recibido", estadoNuevo: "en_proceso" });

      await acciones.darDeBajaOperador("pedro");

      expect(await usuarios()).toContainEqual({ id: "pedro", rol: "vecino", areaId: null });
      expect(await db.select({ usuarioId: historialEstado.usuarioId }).from(historialEstado)).toEqual([{ usuarioId: "pedro" }]);
      expect(refresh).toHaveBeenCalledOnce();
    });

    it.each(["juana", "jefa", "no-existe"])("no toca a un usuario que no es operador (%s)", async (id) => {
      await acciones.darDeBajaOperador(id);
      expect(await usuarios()).toEqual(AL_INICIO());
    });
  });
});

describe("cambiarEstado", () => {
  let vecina: string;
  let alumbrado: number;

  beforeEach(async () => {
    [{ id: vecina }] = await db
      .insert(usuario)
      .values({ id: "vecina", nombre: "Vecina de La Rioja", email: "vecina@ejemplo.com" })
      .returning({ id: usuario.id });
    [{ id: alumbrado }] = await db
      .insert(categoria)
      .values({ nombre: "Alumbrado", areaId: ambiente })
      .returning({ id: categoria.id });
  });

  function crearReclamo(datos: { estado?: EstadoReclamo; categoriaId?: number } = {}) {
    return db
      .insert(reclamo)
      .values({ usuarioId: vecina, categoriaId: bache, ubicacion: { x: -66.8558, y: -29.4131 }, ...datos })
      .returning({ id: reclamo.id })
      .then(([fila]) => fila.id);
  }

  function cambio(estado: string, observacion = "") {
    const datos = new FormData();
    datos.set("estado", estado);
    datos.set("observacion", observacion);
    return datos;
  }

  const estadoDe = (id: number) =>
    db
      .select({ estado: reclamo.estado })
      .from(reclamo)
      .where(eq(reclamo.id, id))
      .then(([fila]) => fila.estado);

  const historialDe = (id: number) =>
    db
      .select({
        usuarioId: historialEstado.usuarioId,
        estadoAnterior: historialEstado.estadoAnterior,
        estadoNuevo: historialEstado.estadoNuevo,
        observacion: historialEstado.observacion,
        creadoEn: historialEstado.creadoEn,
      })
      .from(historialEstado)
      .where(eq(historialEstado.reclamoId, id))
      .orderBy(asc(historialEstado.id));

  it("guarda el cambio en el reclamo y en el historial, con el operador, la observación y la fecha", async () => {
    const operador = await ingresarComo("operador");
    const id = await crearReclamo();
    const antes = Date.now();

    expect(await acciones.cambiarEstado(id, {}, cambio("en_proceso", "  Se asignó cuadrilla "))).toEqual({
      ok: true,
      mensaje: "El reclamo pasó a En proceso.",
    });

    expect(await estadoDe(id)).toBe("en_proceso");
    const historial = await historialDe(id);
    expect(historial).toEqual([
      {
        usuarioId: operador,
        estadoAnterior: "recibido",
        estadoNuevo: "en_proceso",
        observacion: "Se asignó cuadrilla",
        creadoEn: expect.any(Date),
      },
    ]);
    expect(historial[0].creadoEn.getTime()).toBeGreaterThanOrEqual(antes - 1000);
    expect(historial[0].creadoEn.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    // Vuelve a dibujar la pantalla, con el estado y el historial nuevos.
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("sin observación, la guarda vacía", async () => {
    await ingresarComo("operador");
    const id = await crearReclamo({ estado: "en_proceso" });

    expect(await acciones.cambiarEstado(id, {}, cambio("resuelto"))).toMatchObject({ ok: true });

    expect(await historialDe(id)).toMatchObject([{ estadoAnterior: "en_proceso", estadoNuevo: "resuelto", observacion: null }]);
  });

  it("no rechaza un reclamo sin el motivo, y no cambia nada", async () => {
    await ingresarComo("operador");
    const id = await crearReclamo();

    expect(await acciones.cambiarEstado(id, {}, cambio("rechazado", "  "))).toEqual({
      errores: { observacion: "Para rechazar el reclamo, escribí el motivo." },
      valores: { estado: "rechazado", observacion: "  " },
    });

    expect(await estadoDe(id)).toBe("recibido");
    expect(await historialDe(id)).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("con el motivo, lo rechaza", async () => {
    await ingresarComo("operador");
    const id = await crearReclamo();

    expect(await acciones.cambiarEstado(id, {}, cambio("rechazado", "No es en la vía pública."))).toEqual({
      ok: true,
      mensaje: "El reclamo pasó a Rechazado.",
    });

    expect(await estadoDe(id)).toBe("rechazado");
    expect(await historialDe(id)).toMatchObject([{ estadoNuevo: "rechazado", observacion: "No es en la vía pública." }]);
  });

  it("no hace un cambio que no está permitido, y no cambia nada", async () => {
    await ingresarComo("operador");
    const resuelto = await crearReclamo({ estado: "resuelto" });
    const enProceso = await crearReclamo({ estado: "en_proceso" });

    expect(await acciones.cambiarEstado(resuelto, {}, cambio("en_proceso"))).toEqual({
      errores: { estado: "Este reclamo ya está Resuelto: su estado no se puede cambiar." },
      valores: { estado: "en_proceso", observacion: "" },
    });
    expect(await acciones.cambiarEstado(enProceso, {}, cambio("recibido"))).toMatchObject({
      errores: { estado: "Elegí uno de los estados de la lista." },
    });

    expect(await estadoDe(resuelto)).toBe("resuelto");
    expect(await estadoDe(enProceso)).toBe("en_proceso");
    expect(await historialDe(resuelto)).toEqual([]);
    expect(await historialDe(enProceso)).toEqual([]);
  });

  it("un operador no puede cambiar un reclamo de otra área, ni uno anulado o que no existe", async () => {
    await ingresarComo("operador");
    const deOtraArea = await crearReclamo({ categoriaId: alumbrado });
    const anulado = await crearReclamo({ estado: "anulado" });
    const noEncontrado = { mensaje: "No encontramos ese reclamo.", valores: { estado: "en_proceso", observacion: "" } };

    for (const id of [deOtraArea, anulado, 999_999, -1, 1.5, Number.NaN]) {
      expect(await acciones.cambiarEstado(id, {}, cambio("en_proceso"))).toEqual(noEncontrado);
    }

    expect(await estadoDe(deOtraArea)).toBe("recibido");
    expect(await estadoDe(anulado)).toBe("anulado");
    expect(await db.select().from(historialEstado)).toEqual([]);
  });

  // El número llega del navegador. Uno que no entra en la columna del id (un `integer`, como mucho
  // 2.147.483.647) hacía fallar la consulta con un error de la base en lugar de este aviso (#192).
  it.each(["operador", "administrador"] as const)(
    "a un %s, un número de reclamo más grande que el que entra en la base le dice que no lo encuentra",
    async (rol) => {
      await ingresarComo(rol);
      const noEncontrado = { mensaje: "No encontramos ese reclamo.", valores: { estado: "en_proceso", observacion: "" } };

      for (const id of [2_147_483_648, Number.MAX_SAFE_INTEGER]) {
        expect(await acciones.cambiarEstado(id, {}, cambio("en_proceso"))).toEqual(noEncontrado);
      }
      expect(await db.select().from(historialEstado)).toEqual([]);
    },
  );

  it("un administrador puede cambiar un reclamo de cualquier área", async () => {
    const administrador = await ingresarComo("administrador");
    const id = await crearReclamo({ categoriaId: alumbrado });

    expect(await acciones.cambiarEstado(id, {}, cambio("resuelto"))).toMatchObject({ ok: true });

    expect(await estadoDe(id)).toBe("resuelto");
    expect(await historialDe(id)).toMatchObject([{ usuarioId: administrador, estadoNuevo: "resuelto" }]);
  });

  it("si otra persona lo cambia mientras tanto, no pisa su cambio y avisa", async () => {
    await ingresarComo("operador");
    const id = await crearReclamo();

    // Otra persona lo rechaza en otra conexión, y su cambio queda sin confirmar hasta `confirmar()`.
    let confirmar!: () => void;
    let cambiado!: () => void;
    const yaCambio = new Promise<void>((listo) => (cambiado = listo));
    const otraPersona = db.transaction(async (tx) => {
      await tx.update(reclamo).set({ estado: "rechazado" }).where(eq(reclamo.id, id));
      cambiado();
      await new Promise<void>((listo) => (confirmar = listo));
    });
    await yaCambio;

    // La acción lee el reclamo todavía en Recibido y queda esperando para cambiarlo.
    const resultado = acciones.cambiarEstado(id, {}, cambio("en_proceso"));
    await expect.poll(esperandoUnBloqueo).toBe(true);
    confirmar();
    await otraPersona;

    expect(await resultado).toEqual({
      mensaje:
        "Mientras tanto, otra persona cambió el estado de este reclamo. Revisá el historial y, si hace falta, volvé a intentarlo.",
      valores: { estado: "en_proceso", observacion: "" },
    });
    expect(await estadoDe(id)).toBe("rechazado");
    expect(await historialDe(id)).toEqual([]);
    // Vuelve a dibujar la pantalla, para que se vea el estado que dejó la otra persona.
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("un vecino no puede cambiar el estado, y sin sesión lleva al ingreso", async () => {
    const id = await crearReclamo();

    await expect(acciones.cambiarEstado(id, {}, cambio("en_proceso"))).rejects.toEqual(redireccionA("/ingreso"));
    await ingresarComo("vecino");
    await expect(acciones.cambiarEstado(id, {}, cambio("en_proceso"))).rejects.toBeInstanceOf(auth.AccesoDenegado);

    expect(await estadoDe(id)).toBe("recibido");
    expect(await historialDe(id)).toEqual([]);
  });
});
