import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { reclamo } from "./schema";

const ubicacion = getTableConfig(reclamo).columns.find(
  (columna) => columna.name === "ubicacion",
)!;

// Plaza 25 de Mayo, La Rioja, tal como la devuelve PostGIS (EWKB en hexadecimal, SRID 4326).
const PLAZA_EWKB = "0101000020E6100000ADFA5C6DC5B650C044FAEDEBC0693DC0";
const PLAZA = { x: -66.8558, y: -29.4131 };

describe("columna puntoGps", () => {
  it("se crea como punto PostGIS con SRID 4326", () => {
    expect(ubicacion.getSQLType()).toBe("geometry(point, 4326)");
  });

  it("guarda el punto con su SRID, longitud primero", () => {
    expect(ubicacion.mapToDriverValue(PLAZA)).toBe(
      "SRID=4326;POINT(-66.8558 -29.4131)",
    );
  });

  it("lee el punto que devuelve PostGIS", () => {
    expect(ubicacion.mapFromDriverValue(PLAZA_EWKB)).toEqual(PLAZA);
  });
});
