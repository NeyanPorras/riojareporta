import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";

// Tablas y columnas del diagrama entidad-relación (docs/diagrama-entidad-relacion.png).
// Better Auth agrega columnas propias, por eso se comprueba que estén estas, no que sean solo estas.
const DER: Record<string, string[]> = {
  area: ["id", "nombre", "activa"],
  categoria: ["id", "nombre", "area_id", "activa"],
  usuario: ["id", "nombre", "email", "imagen", "rol", "area_id", "nombre_cambiado_en", "creado_en"],
  sesion: ["id", "usuario_id", "expira_en"],
  cuenta: ["id", "usuario_id", "proveedor"],
  reclamo: [
    "id",
    "usuario_id",
    "categoria_id",
    "descripcion",
    "ubicacion",
    "direccion",
    "estado",
    "creado_en",
    "actualizado_en",
  ],
  reclamo_foto: ["id", "reclamo_id", "url", "creado_en"],
  adhesion: ["id", "reclamo_id", "usuario_id", "creado_en"],
  historial_estado: [
    "id",
    "reclamo_id",
    "usuario_id",
    "estado_anterior",
    "estado_nuevo",
    "observacion",
    "creado_en",
  ],
};

const tablas = new Map(
  Object.values(schema as Record<string, unknown>)
    .filter((valor): valor is PgTable => is(valor, PgTable))
    .map((tabla) => [getTableConfig(tabla).name, getTableConfig(tabla)]),
);

describe("esquema de la base de datos", () => {
  it.each(Object.entries(DER))("la tabla %s tiene las columnas del DER", (nombre, columnas) => {
    const tabla = tablas.get(nombre);
    expect(tabla, `falta la tabla ${nombre}`).toBeDefined();
    expect(tabla!.columns.map((columna) => columna.name)).toEqual(
      expect.arrayContaining(columnas),
    );
  });

  it("incluye la tabla de verificación que necesita Better Auth", () => {
    expect(tablas.has("verificacion")).toBe(true);
  });

  it("no permite que un vecino adhiera dos veces al mismo reclamo", () => {
    const unicas = tablas.get("adhesion")!.uniqueConstraints;
    expect(unicas.map((u) => u.columns.map((columna) => columna.name))).toContainEqual([
      "reclamo_id",
      "usuario_id",
    ]);
  });

  it("los reclamos nuevos empiezan en estado recibido", () => {
    const estado = tablas.get("reclamo")!.columns.find((c) => c.name === "estado")!;
    expect(estado.default).toBe("recibido");
    expect(schema.ESTADOS_RECLAMO).toContain("recibido");
  });

  it("los usuarios nuevos son vecinos", () => {
    const rol = tablas.get("usuario")!.columns.find((c) => c.name === "rol")!;
    expect(rol.default).toBe("vecino");
  });
});
