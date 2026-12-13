// Test de integración de la redirección según el rol al entrar (A6), contra la base de tests real
// (`npm run test:int`). Las sesiones se crean en la base y se mandan en la cookie firmada, como lo
// hace el navegador, igual que en `src/shared/auth/requerir.int.test.ts`.
import { serializeSignedCookie } from "better-call";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { area, usuario, type Rol } from "@/shared/db/schema";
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

let redirigirSegunRol: typeof import("./redirigir-segun-rol").redirigirSegunRol;
let requerirRolEnPantalla: typeof import("./redirigir-segun-rol").requerirRolEnPantalla;
let auth: typeof import("@/shared/auth").auth;
beforeAll(async () => {
  ({ redirigirSegunRol, requerirRolEnPantalla } = await import("./redirigir-segun-rol"));
  ({ auth } = await import("@/shared/auth"));
});

beforeEach(async () => {
  await limpiarBase();
  cookieDelPedido = "";
});

// Crea un usuario con ese rol, le abre una sesión y la deja en la cookie del pedido.
async function ingresarComo(rol: Rol) {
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
  const nuevaSesion = await internalAdapter.createSession(nuevo.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", nuevaSesion.token, CLAVE);
  cookieDelPedido = cookie.split(";")[0];
  return { id: nuevo.id };
}

// `redirect()` de Next.js corta lanzando un error cuyo `digest` lleva el destino.
const redireccionA = (ruta: string) => expect.objectContaining({ digest: expect.stringContaining(`;${ruta};`) });

describe("redirigirSegunRol", () => {
  it("un vecino que vino del detalle de un reclamo vuelve ahí (#157)", async () => {
    await ingresarComo("vecino");

    await expect(redirigirSegunRol("/reclamos/12")).rejects.toEqual(redireccionA("/reclamos/12"));
  });

  it("una dirección para volver que no es de la app se ignora: el vecino va al mapa", async () => {
    await ingresarComo("vecino");

    await expect(redirigirSegunRol("https://otro-sitio.com")).rejects.toEqual(redireccionA("/"));
  });

  it("un operador sigue yendo a la bandeja aunque haya una pantalla para volver", async () => {
    await ingresarComo("operador");

    await expect(redirigirSegunRol("/reclamos/12")).rejects.toEqual(redireccionA("/bandeja"));
  });

  it("un vecino llega al mapa", async () => {
    await ingresarComo("vecino");

    await expect(redirigirSegunRol()).rejects.toEqual(redireccionA("/"));
  });

  it("un operador llega a la bandeja", async () => {
    await ingresarComo("operador");

    await expect(redirigirSegunRol()).rejects.toEqual(redireccionA("/bandeja"));
  });

  it("un administrador llega a la bandeja", async () => {
    await ingresarComo("administrador");

    await expect(redirigirSegunRol()).rejects.toEqual(redireccionA("/bandeja"));
  });

  it("sin sesión, vuelve al ingreso", async () => {
    await expect(redirigirSegunRol()).rejects.toEqual(redireccionA("/ingreso"));
  });

  it("usa el rol actual de la base: si la Municipalidad hace operador a un vecino, entra a la bandeja", async () => {
    const { id } = await ingresarComo("vecino");
    const [{ id: areaId }] = await db.insert(area).values({ nombre: "Mantenimiento vial" }).returning({ id: area.id });

    await db.update(usuario).set({ rol: "operador", areaId }).where(eq(usuario.id, id));

    await expect(redirigirSegunRol()).rejects.toEqual(redireccionA("/bandeja"));
  });
});

describe("requerirRolEnPantalla", () => {
  it("un operador abre una pantalla de operador o administrador y recibe su usuario", async () => {
    const { id } = await ingresarComo("operador");

    await expect(requerirRolEnPantalla("operador", "administrador")).resolves.toMatchObject({ id, rol: "operador" });
  });

  it("un administrador abre una pantalla de operador o administrador", async () => {
    const { id } = await ingresarComo("administrador");

    await expect(requerirRolEnPantalla("operador", "administrador")).resolves.toMatchObject({ id, rol: "administrador" });
  });

  it("un vecino que abre una pantalla de operador vuelve al mapa, en lugar de ver un error", async () => {
    await ingresarComo("vecino");

    await expect(requerirRolEnPantalla("operador", "administrador")).rejects.toEqual(redireccionA("/"));
  });

  it("un operador que abre una pantalla de vecino vuelve a la bandeja", async () => {
    await ingresarComo("operador");

    await expect(requerirRolEnPantalla("vecino")).rejects.toEqual(redireccionA("/bandeja"));
  });

  it("sin sesión, va al ingreso", async () => {
    await expect(requerirRolEnPantalla("operador", "administrador")).rejects.toEqual(redireccionA("/ingreso"));
  });
});
