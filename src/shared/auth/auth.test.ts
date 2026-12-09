import { getTableColumns } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/shared/db/schema";

// `shared/db` exige DATABASE_URL al importarse. Estos tests no se conectan a la base:
// el pool de conexiones solo se conecta cuando se hace una consulta.
vi.stubEnv("DATABASE_URL", "postgres://usuario:clave@localhost:5432/sin-uso");
vi.stubEnv("BETTER_AUTH_SECRET", "clave-solo-para-tests");
vi.stubEnv("GOOGLE_CLIENT_ID", "id-de-prueba");
vi.stubEnv("GOOGLE_CLIENT_SECRET", "secreto-de-prueba");

let auth: (typeof import("./index"))["auth"];
beforeAll(async () => {
  ({ auth } = await import("./index"));
});

const tablas = {
  user: schema.usuario,
  session: schema.sesion,
  account: schema.cuenta,
  verification: schema.verificacion,
} as const;

describe("configuración de Better Auth", () => {
  it.each(Object.entries(tablas))("el modelo %s usa una tabla y campos que existen en el esquema", (modelo, tabla) => {
    const opciones = auth.options[modelo as keyof typeof tablas];
    const columnas = Object.keys(getTableColumns(tabla));
    expect(schema).toHaveProperty(opciones.modelName!);
    for (const campo of Object.values(opciones.fields ?? {})) {
      expect(columnas, `${modelo}: ${campo}`).toContain(campo);
    }
  });

  it("el rol y el área existen en el usuario y no los puede elegir quien se registra", () => {
    const extra = auth.options.user.additionalFields;
    const columnas = Object.keys(getTableColumns(schema.usuario));
    expect(columnas).toEqual(expect.arrayContaining(["rol", "areaId"]));
    expect(extra.rol).toMatchObject({ defaultValue: "vecino", input: false });
    expect(extra.areaId).toMatchObject({ input: false });
  });

  it("la ruta /api/auth responde", async () => {
    const respuesta = await auth.handler(new Request("http://localhost:3000/api/auth/ok"));
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true });
  });

  it("el ingreso con Google toma sus credenciales de las variables de entorno", () => {
    expect(auth.options.socialProviders.google).toMatchObject({
      clientId: "id-de-prueba",
      clientSecret: "secreto-de-prueba",
    });
  });
});
