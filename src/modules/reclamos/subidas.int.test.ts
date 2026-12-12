// Test de integración de las fotos que no se usan (#140), contra la base de tests real (`npm run test:int`):
// el límite de URLs de subida por vecino y la limpieza de las fotos que no quedaron en ningún reclamo.
// Las sesiones se arman como en `crear-reclamo.int.test.ts`. El almacenamiento se reemplaza: acá importa
// qué le pide la app. Contra el bucket real lo prueba `src/shared/storage/almacenamiento.int.test.ts`.
import { serializeSignedCookie } from "better-call";
import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cargarDatosIniciales } from "@/shared/db/datos-iniciales";
import { categoria, reclamoFoto, subidaFoto, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import type { FotoGuardada } from "@/shared/storage";
import { FOTOS_POR_DIA, HORAS_PARA_USAR_UNA_FOTO } from "./rules";

const CLAVE = "clave-solo-para-tests";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

let cookieDelPedido = "";
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cookieDelPedido ? { cookie: cookieDelPedido } : {}),
}));

// `after()` de Next.js corre la tarea después de responder, y solo funciona dentro de un pedido.
// Acá se anota la tarea, y cada test decide cuándo correrla.
const tareasParaDespues: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (tarea: () => unknown) => tareasParaDespues.push(tarea) }));

// Almacenamiento simulado: `fotosSubidas` son las fotos que hay en el bucket, por ruta.
const URL_PUBLICA = "https://almacenamiento.ejemplo.com/fotos";
const fotosSubidas = new Map<string, FotoGuardada>();
const borradas: string[] = [];
let borrarFalla = false;
vi.mock("@/shared/storage", () => ({
  obtenerAlmacenamiento: () => ({
    crearUrlDeSubida: async ({ ruta }: { ruta: string }) => ({
      url: `https://firmada.ejemplo.com/${ruta}`,
      enlace: `${URL_PUBLICA}/${ruta}`,
    }),
    enlaceDeRuta: (ruta: string) => `${URL_PUBLICA}/${ruta}`,
    rutaDeEnlace: (enlace: string) =>
      enlace.startsWith(`${URL_PUBLICA}/`) ? enlace.slice(URL_PUBLICA.length + 1) : null,
    leerFoto: async (ruta: string) => fotosSubidas.get(ruta) ?? null,
    borrarFoto: async (ruta: string) => {
      if (borrarFalla) throw new Error("sin conexión con el almacenamiento");
      borradas.push(ruta);
      fotosSubidas.delete(ruta);
    },
  }),
}));

let acciones: typeof import("./actions");
let auth: typeof import("@/shared/auth").auth;
beforeAll(async () => {
  acciones = await import("./actions");
  ({ auth } = await import("@/shared/auth"));
});

let idBache: number;
beforeEach(async () => {
  await limpiarBase();
  await cargarDatosIniciales(db);
  [{ id: idBache }] = await db.select({ id: categoria.id }).from(categoria).where(eq(categoria.nombre, "Bache"));
  cookieDelPedido = "";
  tareasParaDespues.length = 0;
  fotosSubidas.clear();
  borradas.length = 0;
  borrarFalla = false;
});

async function ingresarComoVecino(email = "vecina@ejemplo.com") {
  const { internalAdapter } = await auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: "Vecina", email, emailVerified: true },
    { method: "email-password" },
  );
  const nuevaSesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
  return { id: nuevo.id };
}

// Pide una URL de subida y "sube" la foto, como lo haría el navegador. Devuelve la ruta y el enlace.
async function subirFoto() {
  const resultado = await acciones.pedirUrlDeSubidaDeFoto("image/jpeg");
  if (!resultado.ok) throw new Error(resultado.mensaje);
  const ruta = resultado.enlace.slice(URL_PUBLICA.length + 1);
  fotosSubidas.set(ruta, { type: "image/jpeg", size: 200_000 });
  return { ruta, enlace: resultado.enlace };
}

// Corre lo que la acción dejó para después de responder: la limpieza de las fotos que no se usaron.
async function correrTareasParaDespues() {
  await Promise.all(tareasParaDespues.splice(0).map((tarea) => tarea()));
}

// Simula que las subidas de esas rutas se pidieron hace `horas` horas.
async function envejecer(rutas: string[], horas: number) {
  for (const ruta of rutas) {
    await db
      .update(subidaFoto)
      .set({ creadoEn: sql`now() - make_interval(hours => ${horas})` })
      .where(eq(subidaFoto.ruta, ruta));
  }
}

async function rutasRegistradas() {
  return (await db.select({ ruta: subidaFoto.ruta }).from(subidaFoto)).map((fila) => fila.ruta).sort();
}

const UBICACION = { latitud: -29.4131, longitud: -66.8558 };

describe("pedirUrlDeSubidaDeFoto: límite por vecino (#140)", () => {
  it("anota cada URL que entrega, con la vecina que la pidió", async () => {
    const vecina = await ingresarComoVecino();

    const { ruta } = await subirFoto();

    expect(await db.select({ ruta: subidaFoto.ruta, usuarioId: subidaFoto.usuarioId }).from(subidaFoto)).toEqual([
      { ruta, usuarioId: vecina.id },
    ]);
  });

  it(`entrega hasta ${FOTOS_POR_DIA} URLs en ${HORAS_PARA_USAR_UNA_FOTO} horas, y la siguiente la rechaza sin anotarla`, async () => {
    await ingresarComoVecino();
    for (let i = 0; i < FOTOS_POR_DIA; i += 1) await subirFoto();

    const resultado = await acciones.pedirUrlDeSubidaDeFoto("image/jpeg");

    expect(resultado).toEqual({
      ok: false,
      mensaje: `Llegaste al límite de ${FOTOS_POR_DIA} fotos por día. Probá de nuevo más tarde.`,
    });
    expect(await rutasRegistradas()).toHaveLength(FOTOS_POR_DIA);
  });

  it(`las URLs pedidas hace más de ${HORAS_PARA_USAR_UNA_FOTO} horas no cuentan para el límite`, async () => {
    await ingresarComoVecino();
    const viejas: string[] = [];
    for (let i = 0; i < FOTOS_POR_DIA; i += 1) viejas.push((await subirFoto()).ruta);
    await envejecer(viejas, HORAS_PARA_USAR_UNA_FOTO + 1);

    const resultado = await acciones.pedirUrlDeSubidaDeFoto("image/jpeg");

    expect(resultado.ok).toBe(true);
  });

  it("el límite es de cada vecino: el de otra vecina no lo afecta", async () => {
    await ingresarComoVecino("otra@ejemplo.com");
    for (let i = 0; i < FOTOS_POR_DIA; i += 1) await subirFoto();
    await ingresarComoVecino();

    const resultado = await acciones.pedirUrlDeSubidaDeFoto("image/jpeg");

    expect(resultado.ok).toBe(true);
  });

  it("un tipo que no es foto no se anota ni cuenta", async () => {
    await ingresarComoVecino();

    await acciones.pedirUrlDeSubidaDeFoto("application/pdf");

    expect(await rutasRegistradas()).toEqual([]);
  });
});

describe("limpieza de las fotos que no se usaron (#140)", () => {
  it(`después de entregar una URL, borra del bucket y de la base las fotos de más de ${HORAS_PARA_USAR_UNA_FOTO} horas que no están en ningún reclamo`, async () => {
    await ingresarComoVecino();
    const vieja = await subirFoto();
    const reciente = await subirFoto();
    await envejecer([vieja.ruta], HORAS_PARA_USAR_UNA_FOTO + 1);
    tareasParaDespues.length = 0;

    await subirFoto();
    await correrTareasParaDespues();

    expect(borradas).toEqual([vieja.ruta]);
    expect(fotosSubidas.has(reciente.ruta)).toBe(true);
    expect(await rutasRegistradas()).not.toContain(vieja.ruta);
    expect(await rutasRegistradas()).toContain(reciente.ruta);
  });

  it("al crear el reclamo, sus fotos dejan de estar anotadas: la limpieza nunca las borra", async () => {
    await ingresarComoVecino();
    const foto = await subirFoto();

    const resultado = await acciones.crearReclamo({ categoriaId: idBache, fotos: [foto.enlace], ubicacion: UBICACION });

    expect(resultado.ok).toBe(true);
    expect(await rutasRegistradas()).toEqual([]);
  });

  it("si una foto vieja anotada ya está en un reclamo, no la borra del bucket, solo deja de anotarla", async () => {
    await ingresarComoVecino();
    const foto = await subirFoto();
    await acciones.crearReclamo({ categoriaId: idBache, fotos: [foto.enlace], ubicacion: UBICACION });
    // Por ejemplo, si quedó anotada de antes: se vuelve a anotar a mano y se envejece.
    await db.insert(subidaFoto).values({ ruta: foto.ruta });
    await envejecer([foto.ruta], HORAS_PARA_USAR_UNA_FOTO + 1);
    tareasParaDespues.length = 0;

    await subirFoto();
    await correrTareasParaDespues();

    expect(borradas).toEqual([]);
    expect(fotosSubidas.has(foto.ruta)).toBe(true);
    expect(await db.select().from(reclamoFoto)).toHaveLength(1);
    expect(await rutasRegistradas()).not.toContain(foto.ruta);
  });

  it("si el bucket no responde, la foto sigue anotada para borrarla la próxima vez", async () => {
    await ingresarComoVecino();
    const vieja = await subirFoto();
    await envejecer([vieja.ruta], HORAS_PARA_USAR_UNA_FOTO + 1);
    tareasParaDespues.length = 0;
    borrarFalla = true;
    vi.spyOn(console, "error").mockImplementationOnce(() => {});

    const resultado = await acciones.pedirUrlDeSubidaDeFoto("image/jpeg");
    await correrTareasParaDespues();

    expect(resultado.ok).toBe(true);
    expect(await rutasRegistradas()).toContain(vieja.ruta);
  });

  it("si se borra el usuario, sus fotos siguen anotadas para poder limpiarlas", async () => {
    const vecina = await ingresarComoVecino();
    const { ruta } = await subirFoto();

    await db.delete(usuario).where(eq(usuario.id, vecina.id));

    expect(await db.select({ ruta: subidaFoto.ruta, usuarioId: subidaFoto.usuarioId }).from(subidaFoto)).toEqual([
      { ruta, usuarioId: null },
    ]);
  });
});
