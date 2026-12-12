// Test de integración de la acción `anularReclamo` (R11), contra la base de tests real (`npm run test:int`).
// Las sesiones se crean en la base y se mandan en la cookie firmada, como lo hace el navegador, igual
// que en `crear-reclamo.int.test.ts`.
import { serializeSignedCookie } from "better-call";
import { asc, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { cargarDatosIniciales } from "@/shared/db/datos-iniciales";
import { area, categoria, historialEstado, reclamo, usuario, type EstadoReclamo, type Rol } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";

const CLAVE = "clave-solo-para-tests";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");

// `headers()` de Next.js solo funciona dentro de un pedido: se reemplaza por los encabezados
// del pedido simulado, que llevan la cookie de sesión de cada test.
let cookieDelPedido = "";
vi.mock("next/headers", () => ({
  headers: async () => new Headers(cookieDelPedido ? { cookie: cookieDelPedido } : {}),
}));

// `refresh()` vuelve a dibujar la pantalla, y fuera de un pedido falla: acá solo se cuenta.
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh }));

let anularReclamo: typeof import("./actions").anularReclamo;
let auth: typeof import("@/shared/auth").auth;
beforeAll(async () => {
  ({ anularReclamo } = await import("./actions"));
  ({ auth } = await import("@/shared/auth"));
});

let idBache: number;
beforeEach(async () => {
  await limpiarBase();
  await cargarDatosIniciales(db);
  [{ id: idBache }] = await db.select({ id: categoria.id }).from(categoria).where(eq(categoria.nombre, "Bache"));
  cookieDelPedido = "";
  refresh.mockClear();
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol, email = `${rol}@ejemplo.com`) {
  const { internalAdapter } = await auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: `Usuario ${rol}`, email, emailVerified: true },
    { method: "email-password" },
  );
  // Todo operador tiene un área: la base no admite uno sin área.
  let areaId: number | null = null;
  if (rol === "operador") [{ id: areaId }] = await db.select({ id: area.id }).from(area).limit(1);
  await db.update(usuario).set({ rol, areaId }).where(eq(usuario.id, nuevo.id));
  const nuevaSesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
  return { id: nuevo.id };
}

const PLAZA = { x: -66.8558, y: -29.4131 };

// Un reclamo de ese vecino, en ese estado, con el primer registro del historial, como lo deja `crearReclamo`.
async function reclamoDe(usuarioId: string, estado: EstadoReclamo = "recibido") {
  const [{ id }] = await db
    .insert(reclamo)
    .values({ usuarioId, categoriaId: idBache, ubicacion: PLAZA, estado })
    .returning({ id: reclamo.id });
  await db.insert(historialEstado).values({ reclamoId: id, usuarioId, estadoAnterior: null, estadoNuevo: "recibido" });
  return id;
}

async function estadoDe(id: number) {
  const [fila] = await db.select({ estado: reclamo.estado }).from(reclamo).where(eq(reclamo.id, id));
  return fila.estado;
}

async function historialDe(id: number) {
  return db
    .select({
      usuarioId: historialEstado.usuarioId,
      estadoAnterior: historialEstado.estadoAnterior,
      estadoNuevo: historialEstado.estadoNuevo,
      observacion: historialEstado.observacion,
    })
    .from(historialEstado)
    .where(eq(historialEstado.reclamoId, id))
    .orderBy(asc(historialEstado.id));
}

// `redirect()` de Next.js corta lanzando un error cuyo `digest` lleva el destino.
const redireccionA = (ruta: string) => expect.objectContaining({ digest: expect.stringContaining(`;${ruta};`) });

const NO_ENCONTRADO = { ok: false, mensaje: "No encontramos ese reclamo." };

describe("anularReclamo", () => {
  it("anula el reclamo de la vecina en Recibido y lo anota en el historial", async () => {
    const vecina = await ingresarComo("vecino");
    const id = await reclamoDe(vecina.id);

    expect(await anularReclamo(id)).toEqual({ ok: true });

    expect(await estadoDe(id)).toBe("anulado");
    expect(await historialDe(id)).toEqual([
      { usuarioId: vecina.id, estadoAnterior: null, estadoNuevo: "recibido", observacion: null },
      { usuarioId: vecina.id, estadoAnterior: "recibido", estadoNuevo: "anulado", observacion: null },
    ]);
    // Vuelve a dibujar el detalle, que ya muestra el reclamo anulado y sin el botón.
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each(["en_proceso", "resuelto", "rechazado", "anulado"] as const)(
    "en %s lo rechaza, sin cambiar el reclamo ni anotar nada",
    async (estado) => {
      const vecina = await ingresarComo("vecino");
      const id = await reclamoDe(vecina.id, estado);

      expect(await anularReclamo(id)).toEqual({
        ok: false,
        mensaje: "Este reclamo ya no se puede anular: solo se anula mientras está en Recibido.",
      });

      expect(await estadoDe(id)).toBe(estado);
      expect(await historialDe(id)).toHaveLength(1);
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it("el reclamo de otro vecino no se encuentra, y no lo toca", async () => {
    const otro = await ingresarComo("vecino", "otro@ejemplo.com");
    const ajeno = await reclamoDe(otro.id);
    await ingresarComo("vecino", "vecina@ejemplo.com");

    expect(await anularReclamo(ajeno)).toEqual(NO_ENCONTRADO);

    expect(await estadoDe(ajeno)).toBe("recibido");
    expect(await historialDe(ajeno)).toHaveLength(1);
  });

  it.each([999_999, 2_147_483_648, 0, -1, 1.5, Number.NaN])("con el número %s no encuentra nada", async (id) => {
    await ingresarComo("vecino");

    expect(await anularReclamo(id)).toEqual(NO_ENCONTRADO);
  });

  it("sin sesión, lleva al ingreso y no anula", async () => {
    const vecina = await ingresarComo("vecino");
    const id = await reclamoDe(vecina.id);
    cookieDelPedido = "";

    await expect(anularReclamo(id)).rejects.toEqual(redireccionA("/ingreso"));
    expect(await estadoDe(id)).toBe("recibido");
  });

  it.each(["operador", "administrador"] as const)("un %s no puede: recibe AccesoDenegado", async (rol) => {
    const vecina = await ingresarComo("vecino");
    const id = await reclamoDe(vecina.id);
    await ingresarComo(rol);

    await expect(anularReclamo(id)).rejects.toMatchObject({ name: "AccesoDenegado" });
    expect(await estadoDe(id)).toBe("recibido");
    expect(await historialDe(id)).toHaveLength(1);
  });
});
