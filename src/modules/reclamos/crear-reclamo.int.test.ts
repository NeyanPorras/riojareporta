// Test de integración de la acción `crearReclamo` (R4), contra la base de tests real (`npm run test:int`).
// Las sesiones se crean en la base y se mandan en la cookie firmada, como lo hace el navegador, igual
// que en `src/modules/auth/redirigir-segun-rol.int.test.ts`. El almacenamiento de fotos se reemplaza:
// acá importa qué hace la acción con lo que responde. Contra el bucket real lo prueba
// `src/shared/storage/almacenamiento.int.test.ts`.
import { serializeSignedCookie } from "better-call";
import { asc, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cargarDatosIniciales } from "@/shared/db/datos-iniciales";
import { area, categoria, historialEstado, reclamo, reclamoFoto, usuario, type Rol } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";
import type { FotoGuardada } from "@/shared/storage";

const CLAVE = "clave-solo-para-tests";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

// `headers()` de Next.js solo funciona dentro de un pedido: se reemplaza por los encabezados
// del pedido simulado, que llevan la cookie de sesión de cada test.
let cookieDelPedido = "";
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cookieDelPedido ? { cookie: cookieDelPedido } : {}),
}));

// Almacenamiento simulado: las fotos "subidas" son las de `fotosSubidas`, por ruta.
const URL_PUBLICA = "https://almacenamiento.ejemplo.com/fotos";
const fotosSubidas = new Map<string, FotoGuardada>();
let almacenamientoCaido = false;
vi.mock("@/shared/storage", () => ({
  obtenerAlmacenamiento: () => ({
    rutaDeEnlace: (enlace: string) =>
      enlace.startsWith(`${URL_PUBLICA}/`) ? enlace.slice(URL_PUBLICA.length + 1) : null,
    leerFoto: async (ruta: string) => {
      if (almacenamientoCaido) throw new Error("sin conexión con el almacenamiento");
      return fotosSubidas.get(ruta) ?? null;
    },
  }),
}));

// La consulta real, envuelta para que un test pueda simular que dos reclamos con la misma foto
// pasan el control a la vez (#149).
vi.mock("./queries", async (original) => {
  const real = await original<typeof import("./queries")>();
  return { ...real, enlacesDeFotosYaUsados: vi.fn(real.enlacesDeFotosYaUsados) };
});
const consultas = await import("./queries");

let crearReclamo: typeof import("./actions").crearReclamo;
let auth: typeof import("@/shared/auth").auth;
beforeAll(async () => {
  ({ crearReclamo } = await import("./actions"));
  ({ auth } = await import("@/shared/auth"));
});

let idBache: number;
beforeEach(async () => {
  await limpiarBase();
  await cargarDatosIniciales(db);
  [{ id: idBache }] = await db.select({ id: categoria.id }).from(categoria).where(eq(categoria.nombre, "Bache"));
  cookieDelPedido = "";
  fotosSubidas.clear();
  almacenamientoCaido = false;
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol, email = `${rol}@ejemplo.com`) {
  const { internalAdapter } = await auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: `Usuario ${rol}`, email, emailVerified: true },
    { method: "email-password" },
  );
  let areaId: number | null = null;
  if (rol === "operador") [{ id: areaId }] = await db.select({ id: area.id }).from(area).limit(1);
  await db.update(usuario).set({ rol, areaId }).where(eq(usuario.id, nuevo.id));
  const nuevaSesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
  return { id: nuevo.id };
}

let numeroDeFoto = 0;
// "Sube" una foto con ese tipo y tamaño, como lo haría el navegador con la URL firmada, y
// devuelve su enlace. El nombre tiene la forma que arma `pedirUrlDeSubidaDeFoto`.
function subirFoto(foto: Partial<FotoGuardada> = {}, extension = "jpg") {
  numeroDeFoto += 1;
  const ruta = `reclamos/00000000-0000-4000-8000-${String(numeroDeFoto).padStart(12, "0")}.${extension}`;
  fotosSubidas.set(ruta, { type: "image/jpeg", size: 200_000, ...foto });
  return `${URL_PUBLICA}/${ruta}`;
}

const UBICACION = { latitud: -29.4131, longitud: -66.8558 };

function datosValidos(cambios: Partial<Parameters<typeof crearReclamo>[0]> = {}) {
  return { categoriaId: idBache, fotos: [subirFoto()], ubicacion: UBICACION, ...cambios };
}

async function cantidadDeReclamos() {
  return (await db.select({ id: reclamo.id }).from(reclamo)).length;
}

// `redirect()` de Next.js corta lanzando un error cuyo `digest` lleva el destino.
const redireccionA = (ruta: string) => expect.objectContaining({ digest: expect.stringContaining(`;${ruta};`) });

describe("crearReclamo", () => {
  it("guarda el reclamo en Recibido, con sus fotos en orden y el primer registro del historial", async () => {
    const vecina = await ingresarComo("vecino");
    const fotos = [subirFoto(), subirFoto({ type: "image/png" }, "png"), subirFoto({ type: "image/webp" }, "webp")];

    const resultado = await crearReclamo({
      categoriaId: idBache,
      fotos,
      ubicacion: UBICACION,
      descripcion: "  Pozo grande frente a la escuela  ",
      direccion: "Av. San Martín 123",
    });

    expect(resultado).toEqual({ ok: true, id: expect.any(Number) });
    const id = resultado.ok ? resultado.id : -1;
    const [guardado] = await db.select().from(reclamo).where(eq(reclamo.id, id));
    expect(guardado).toMatchObject({
      usuarioId: vecina.id,
      categoriaId: idBache,
      estado: "recibido",
      descripcion: "Pozo grande frente a la escuela",
      direccion: "Av. San Martín 123",
      ubicacion: { x: UBICACION.longitud, y: UBICACION.latitud },
    });
    const enlaces = await db
      .select({ url: reclamoFoto.url })
      .from(reclamoFoto)
      .where(eq(reclamoFoto.reclamoId, id))
      .orderBy(asc(reclamoFoto.id));
    expect(enlaces.map((foto) => foto.url)).toEqual(fotos);
    const historial = await db.select().from(historialEstado).where(eq(historialEstado.reclamoId, id));
    expect(historial).toEqual([
      expect.objectContaining({ usuarioId: vecina.id, estadoAnterior: null, estadoNuevo: "recibido", observacion: null }),
    ]);
  });

  it("sin descripción ni dirección, las guarda vacías", async () => {
    await ingresarComo("vecino");

    const resultado = await crearReclamo(datosValidos({ descripcion: "   " }));

    const [guardado] = await db.select().from(reclamo).where(eq(reclamo.id, resultado.ok ? resultado.id : -1));
    expect(guardado).toMatchObject({ descripcion: null, direccion: null });
  });

  it("ignora un estado o un usuario que mande el navegador", async () => {
    const otro = await ingresarComo("vecino", "otro@ejemplo.com");
    // La sesión que queda en la cookie es la última: la de la vecina que envía el reclamo.
    const vecina = await ingresarComo("vecino");

    const resultado = await crearReclamo({ ...datosValidos(), estado: "resuelto", usuarioId: otro.id } as never);

    const [guardado] = await db.select().from(reclamo).where(eq(reclamo.id, resultado.ok ? resultado.id : -1));
    expect(guardado).toMatchObject({ estado: "recibido", usuarioId: vecina.id });
  });

  describe("quién puede crear un reclamo", () => {
    it("sin sesión, lleva al ingreso y no guarda nada", async () => {
      await expect(crearReclamo(datosValidos())).rejects.toEqual(redireccionA("/ingreso"));
      expect(await cantidadDeReclamos()).toBe(0);
    });

    it.each(["operador", "administrador"] as const)("un %s no puede: recibe AccesoDenegado", async (rol) => {
      await ingresarComo(rol);

      await expect(crearReclamo(datosValidos())).rejects.toMatchObject({ name: "AccesoDenegado" });
      expect(await cantidadDeReclamos()).toBe(0);
    });
  });

  describe("rechaza el reclamo, sin guardar nada", () => {
    beforeEach(async () => {
      await ingresarComo("vecino");
    });

    async function rechazo(datos: unknown) {
      const resultado = await crearReclamo(datos as Parameters<typeof crearReclamo>[0]);
      expect(await cantidadDeReclamos()).toBe(0);
      return resultado;
    }

    it("con datos que no tienen la forma esperada", async () => {
      expect(await rechazo(null)).toEqual({ ok: false, mensaje: "Revisá los datos del reclamo y probá de nuevo." });
      expect(await rechazo({ ...datosValidos(), descripcion: 42 })).toEqual({
        ok: false,
        mensaje: "Revisá los datos del reclamo y probá de nuevo.",
      });
    });

    it("sin ubicación", async () => {
      expect(await rechazo({ ...datosValidos(), ubicacion: undefined })).toEqual({
        ok: false,
        mensaje: "Marcá en el mapa dónde está el problema.",
      });
    });

    it("con una ubicación fuera de la ciudad de La Rioja (#151)", async () => {
      // Chilecito, en la misma provincia: la Municipalidad de la ciudad no lo atiende.
      expect(await rechazo({ ...datosValidos(), ubicacion: { latitud: -29.1619, longitud: -67.4975 } })).toEqual({
        ok: false,
        mensaje: "La ubicación tiene que estar dentro de la ciudad de La Rioja.",
      });
    });

    it("con una categoría que un administrador dio de baja", async () => {
      await db.update(categoria).set({ activa: false }).where(eq(categoria.id, idBache));

      expect(await rechazo(datosValidos())).toEqual({
        ok: false,
        mensaje: "Esa categoría ya no está disponible. Elegí otra.",
      });
    });

    it("con una categoría que no existe", async () => {
      expect(await rechazo(datosValidos({ categoriaId: 999_999 }))).toEqual({
        ok: false,
        mensaje: "Esa categoría ya no está disponible. Elegí otra.",
      });
    });

    it("sin fotos", async () => {
      expect(await rechazo(datosValidos({ fotos: [] }))).toEqual({
        ok: false,
        mensaje: "Agregá al menos una foto del problema.",
      });
    });

    it("con más de 3 fotos", async () => {
      const fotos = [subirFoto(), subirFoto(), subirFoto(), subirFoto()];

      expect(await rechazo(datosValidos({ fotos }))).toEqual({ ok: false, mensaje: "Podés subir como máximo 3 fotos." });
    });

    it.each([
      ["de otro sitio", "https://otro-sitio.com/reclamos/00000000-0000-4000-8000-000000000001.jpg"],
      ["del almacenamiento pero fuera de la carpeta de reclamos", `${URL_PUBLICA}/pruebas/foto.jpg`],
    ])("con el enlace de una foto %s", async (_, enlace) => {
      expect(await rechazo(datosValidos({ fotos: [subirFoto(), enlace] }))).toEqual({
        ok: false,
        mensaje: "La foto 2 no es válida. Volvé a subirla.",
      });
    });

    it("con una foto que no terminó de subirse", async () => {
      const enlace = subirFoto();
      fotosSubidas.clear();

      expect(await rechazo(datosValidos({ fotos: [enlace] }))).toEqual({
        ok: false,
        mensaje: "La foto 1 no terminó de subirse. Volvé a subirla.",
      });
    });

    it("con una foto que en el almacenamiento no es JPG, PNG o WebP, aunque el enlace termine en .jpg", async () => {
      const fotos = [subirFoto(), subirFoto({ type: "text/html" })];

      expect(await rechazo(datosValidos({ fotos }))).toEqual({
        ok: false,
        mensaje: "La foto 2 no es una imagen JPG, PNG o WebP.",
      });
    });

    it("con una foto de más de 5 MB en el almacenamiento", async () => {
      const fotos = [subirFoto({ size: 5 * 1024 * 1024 + 1 })];

      expect(await rechazo(datosValidos({ fotos }))).toEqual({ ok: false, mensaje: "La foto 1 supera los 5 MB." });
    });

    it("con la misma foto dos veces", async () => {
      const enlace = subirFoto();

      expect(await rechazo(datosValidos({ fotos: [enlace, enlace] }))).toEqual({
        ok: false,
        mensaje: "Elegiste la misma foto más de una vez.",
      });
    });

    it("con una foto que ya está en otro reclamo", async () => {
      const enlace = subirFoto();
      expect(await crearReclamo(datosValidos({ fotos: [enlace] }))).toMatchObject({ ok: true });

      const resultado = await crearReclamo(datosValidos({ fotos: [subirFoto(), enlace] }));

      expect(resultado).toEqual({ ok: false, mensaje: "La foto 2 ya está en otro reclamo. Elegí otra." });
      expect(await cantidadDeReclamos()).toBe(1);
    });

    // Dos reclamos con la misma foto enviados a la vez pasan los dos el control de "ya está en otro
    // reclamo". La base admite cada enlace una sola vez: el segundo se frena ahí (#149).
    it("con una foto que otro reclamo guardó mientras tanto: la base lo frena y avisa igual", async () => {
      const enlace = subirFoto();
      expect(await crearReclamo(datosValidos({ fotos: [enlace] }))).toMatchObject({ ok: true });
      // Este pedido hizo el control antes de que se guardara el primero.
      vi.mocked(consultas.enlacesDeFotosYaUsados).mockResolvedValueOnce([]);

      const resultado = await crearReclamo(datosValidos({ fotos: [subirFoto(), enlace] }));

      expect(resultado).toEqual({ ok: false, mensaje: "La foto 2 ya está en otro reclamo. Elegí otra." });
      expect(await cantidadDeReclamos()).toBe(1);
      expect(await db.select({ url: reclamoFoto.url }).from(reclamoFoto)).toEqual([{ url: enlace }]);
    });

    it("si no se puede consultar el almacenamiento, avisa que pruebe más tarde", async () => {
      almacenamientoCaido = true;

      expect(await rechazo(datosValidos())).toEqual({
        ok: false,
        mensaje: "No se pudo enviar el reclamo. Probá de nuevo en unos minutos.",
      });
    });
  });
});

describe("la tabla reclamo_foto", () => {
  it("no admite el mismo enlace dos veces, aunque sea en reclamos distintos (#149)", async () => {
    const { id: vecina } = await ingresarComo("vecino");
    const [primero, segundo] = await db
      .insert(reclamo)
      .values([0, 1].map(() => ({ usuarioId: vecina, categoriaId: idBache, ubicacion: { x: -66.8558, y: -29.4131 } })))
      .returning({ id: reclamo.id });
    const enlace = `${URL_PUBLICA}/reclamos/00000000-0000-4000-8000-000000000999.jpg`;
    await db.insert(reclamoFoto).values({ reclamoId: primero.id, url: enlace });

    await expect(db.insert(reclamoFoto).values({ reclamoId: segundo.id, url: enlace })).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "23505", constraint: "reclamo_foto_url_unique" }),
    });
    expect(await db.select().from(reclamoFoto)).toHaveLength(1);
  });
});
