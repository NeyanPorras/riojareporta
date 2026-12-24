// Test de integración: un vecino no puede darse otro rol ni un área a través de la API de Better Auth.
// Corre contra la base de tests real (`npm run test:int`).
import { serializeSignedCookie } from "better-call";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/shared/db";
import { area, usuario } from "@/shared/db/schema";
import { limpiarBase } from "@/shared/db/tests/limpiar-base";

const CLAVE = "clave-solo-para-tests";
const ORIGEN = "http://localhost:3000";
vi.stubEnv("BETTER_AUTH_SECRET", CLAVE);
vi.stubEnv("BETTER_AUTH_URL", ORIGEN);

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

beforeEach(limpiarBase);

// Crea un vecino con una sesión abierta y devuelve su id y la cookie firmada, como la que guarda el navegador.
async function vecinoConSesion() {
  const { internalAdapter } = await auth.$context;
  const vecino = await internalAdapter.createUser(
    { name: "Vecina", email: "vecina@ejemplo.com", emailVerified: true },
    { method: "email-password" },
  );
  const sesion = await internalAdapter.createSession(vecino.id);
  const cookie = await serializeSignedCookie("better-auth.session_token", sesion.token, CLAVE);
  return { id: vecino.id, cookie: cookie.split(";")[0] };
}

// Llama a /api/auth/update-user como lo haría el navegador del vecino.
function actualizarUsuario(cookie: string, datos: Record<string, unknown>) {
  return auth.handler(
    new Request(`${ORIGEN}/api/auth/update-user`, {
      method: "POST",
      headers: { cookie, origin: ORIGEN, "content-type": "application/json" },
      body: JSON.stringify(datos),
    }),
  );
}

async function leerUsuario(id: string) {
  const [fila] = await db.select().from(usuario).where(eq(usuario.id, id));
  return fila;
}

it("un operador también puede cambiar su nombre, y sigue siendo operador", async () => {
  const [ambiente] = await db.insert(area).values({ nombre: "Ambiente" }).returning();
  const { id, cookie } = await vecinoConSesion();
  await db.update(usuario).set({ rol: "operador", areaId: ambiente.id }).where(eq(usuario.id, id));

  expect((await actualizarUsuario(cookie, { name: "Operadora Renombrada" })).status).toBe(200);

  expect(await leerUsuario(id)).toMatchObject({ nombre: "Operadora Renombrada", rol: "operador", areaId: ambiente.id });
});

describe("un vecino con sesión", () => {
  it("puede cambiar su nombre (la sesión funciona)", async () => {
    const { id, cookie } = await vecinoConSesion();

    const respuesta = await actualizarUsuario(cookie, { name: "Vecina Renombrada" });

    expect(respuesta.status).toBe(200);
    expect((await leerUsuario(id)).nombre).toBe("Vecina Renombrada");
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
  ])("no puede quedarse sin nombre (%s)", async (_caso, name) => {
    const { id, cookie } = await vecinoConSesion();

    const respuesta = await actualizarUsuario(cookie, { name });

    expect(respuesta.status).toBe(400);
    expect((await leerUsuario(id)).nombre).toBe("Vecina");
  });

  it.each([
    ["el rol de administrador", { rol: "administrador" }],
    ["el rol de operador", { rol: "operador" }],
    ["un área", { areaId: 1 }],
    ["un rol y un área junto con su nombre", { name: "Otro nombre", rol: "operador", areaId: 1 }],
  ])("no puede darse %s", async (_caso, datos) => {
    await db.insert(area).values({ nombre: "Alumbrado Público" });
    const { id, cookie } = await vecinoConSesion();

    const respuesta = await actualizarUsuario(cookie, datos);

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ code: "FIELD_NOT_ALLOWED" });
    expect(await leerUsuario(id)).toMatchObject({ nombre: "Vecina", rol: "vecino", areaId: null });
  });
});
