import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO } from "@/shared/db/schema";
import { direccionDelDetalle, marcadorDeReclamo, NOMBRE_DEL_ESTADO } from "./rules";

describe("marcadorDeReclamo", () => {
  const reclamo = {
    id: 12,
    ubicacion: { x: -66.8558, y: -29.4131 },
    estado: "en_proceso",
    categoriaId: 1,
    categoria: "Bache",
  } as const;

  it("pone el pin en la ubicación del reclamo, con la longitud primero como pide MapLibre", () => {
    expect(marcadorDeReclamo(reclamo).posicion).toEqual([-66.8558, -29.4131]);
  });

  it("al tocarlo abre el detalle del reclamo", () => {
    expect(marcadorDeReclamo(reclamo).href).toBe("/reclamos/12");
    expect(direccionDelDetalle(12)).toBe("/reclamos/12");
  });

  it("tiene una etiqueta con el número, la categoría y el estado", () => {
    expect(marcadorDeReclamo(reclamo)).toMatchObject({ id: 12, etiqueta: "Reclamo 12: Bache, En proceso" });
  });
});

describe("NOMBRE_DEL_ESTADO", () => {
  it("tiene un nombre para cada estado", () => {
    for (const estado of ESTADOS_RECLAMO) expect(NOMBRE_DEL_ESTADO[estado]).toMatch(/^[A-Z]/);
  });
});
