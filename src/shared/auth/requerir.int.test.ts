// Test de integración de `obtenerUsuarioConSesion`, `requerirSesion` y `requerirRol` (A5), contra la base de tests real
// (`npm run test:int`). Las sesiones se crean en la base y se mandan en la cookie firmada,
// como lo hace el navegador; así se prueba también que el rol se lee de la base en cada pedido.
import { serializeSignedCookie } from "better-call";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { area, sesion, usuario, type Rol } from "@/shared/db/schema";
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

let modulo: typeof import("./index");
beforeAll(async () => {
  modulo = await import("./index");
});

beforeEach(async () => {
  await limpiarBase();
  cookieDelPedido = "";
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol) {
  const { internalAdapter } = await modulo.auth.$context;
  const nuevo = await internalAdapter.createUser(
    { name: `Usuario ${rol}`, email: `${rol}@ejemplo.com`, emailVerified: true },
    { method: "email-password" },
  );
  let areaId: number | null = null;
  if (rol === "operador") {
    [{ id: areaId }] = await db.insert(area).values({ nombre: "Alumbrado" }).returning({ id: area.id });
  }
  await db.update(usuario).set({ rol, areaId }).where(eq(usuario.id, nuevo.id));
  const nuevaSesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
  return { id: nuevo.id, areaId, token: nuevaSesion.token };
}

// `redirect()` de Next.js corta lanzando un error cuyo `digest` lleva el destino.
const redireccionAlIngreso = expect.objectContaining({
  digest: expect.stringContaining(";/ingreso;"),
});

describe("obtenerUsuarioConSesion", () => {
  it("sin sesión, devuelve undefined en lugar de enviar al ingreso", async () => {
    await expect(modulo.obtenerUsuarioConSesion()).resolves.toBeUndefined();
  });

  it("con la sesión vencida, devuelve undefined", async () => {
    const { token } = await ingresarComo("vecino");
    await db.update(sesion).set({ expiraEn: new Date(Date.now() - 1000) }).where(eq(sesion.token, token));

    await expect(modulo.obtenerUsuarioConSesion()).resolves.toBeUndefined();
  });

  it("con sesión, devuelve el usuario con su rol", async () => {
    const { id } = await ingresarComo("vecino");

    await expect(modulo.obtenerUsuarioConSesion()).resolves.toMatchObject({ id, rol: "vecino" });
  });
});

describe("requerirSesion", () => {
  it("sin sesión, envía al ingreso", async () => {
    await expect(modulo.requerirSesion()).rejects.toEqual(redireccionAlIngreso);
  });

  it("con una cookie inventada, envía al ingreso", async () => {
    cookieDelPedido = "better-auth.session_token=token-inventado.firma-falsa";

    await expect(modulo.requerirSesion()).rejects.toEqual(redireccionAlIngreso);
  });

  it("con la sesión vencida, envía al ingreso", async () => {
    const { token } = await ingresarComo("vecino");
    await db.update(sesion).set({ expiraEn: new Date(Date.now() - 1000) }).where(eq(sesion.token, token));

    await expect(modulo.requerirSesion()).rejects.toEqual(redireccionAlIngreso);
  });

  it("con sesión, devuelve el usuario con su rol y su área", async () => {
    const { id, areaId } = await ingresarComo("operador");

    const actual = await modulo.requerirSesion();

    expect(actual).toMatchObject({ id, email: "operador@ejemplo.com", rol: "operador", areaId });
  });
});

describe("requerirRol", () => {
  it('un vecino no pasa requerirRol("operador")', async () => {
    await ingresarComo("vecino");

    await expect(modulo.requerirRol("operador")).rejects.toThrow(modulo.AccesoDenegado);
  });

  it("un vecino no pasa una acción de operador o administrador", async () => {
    await ingresarComo("vecino");

    await expect(modulo.requerirRol("operador", "administrador")).rejects.toThrow(modulo.AccesoDenegado);
  });

  it('un administrador no pasa requerirRol("operador"): cada acción lista sus roles', async () => {
    await ingresarComo("administrador");

    await expect(modulo.requerirRol("operador")).rejects.toThrow(modulo.AccesoDenegado);
  });

  it("un operador pasa una acción de operador y recibe su usuario, con el área", async () => {
    const { id, areaId } = await ingresarComo("operador");

    const actual = await modulo.requerirRol("operador");

    expect(actual).toMatchObject({ id, rol: "operador", areaId });
  });

  it("un administrador pasa una acción de operador o administrador", async () => {
    const { id } = await ingresarComo("administrador");

    await expect(modulo.requerirRol("operador", "administrador")).resolves.toMatchObject({ id, rol: "administrador" });
  });

  it("sin sesión, envía al ingreso en lugar de negar el acceso", async () => {
    await expect(modulo.requerirRol("operador")).rejects.toEqual(redireccionAlIngreso);
  });

  it("si la Municipalidad le quita el rol, la sesión abierta deja de pasar", async () => {
    const { id } = await ingresarComo("operador");
    await expect(modulo.requerirRol("operador")).resolves.toMatchObject({ id });

    await db.update(usuario).set({ rol: "vecino", areaId: null }).where(eq(usuario.id, id));

    await expect(modulo.requerirRol("operador")).rejects.toThrow(modulo.AccesoDenegado);
  });
});
