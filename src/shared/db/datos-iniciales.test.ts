import { describe, expect, it } from "vitest";
import { AREAS_INICIALES, CATEGORIAS_INICIALES } from "./datos-iniciales";

describe("datos iniciales", () => {
  it("tiene las 4 áreas municipales", () => {
    expect(AREAS_INICIALES).toEqual([
      "Mantenimiento vial",
      "Dirección General de Electromecánica",
      "Secretaría de Ambiente",
      "Dirección de Arbolado",
    ]);
  });

  it("tiene las 4 categorías, cada una con el área que la atiende", () => {
    expect(CATEGORIAS_INICIALES).toEqual([
      { nombre: "Bache", area: "Mantenimiento vial" },
      { nombre: "Alumbrado", area: "Dirección General de Electromecánica" },
      { nombre: "Basural", area: "Secretaría de Ambiente" },
      { nombre: "Poda", area: "Dirección de Arbolado" },
    ]);
  });

  it("asigna cada categoría a un área que existe en los datos iniciales", () => {
    for (const { area } of CATEGORIAS_INICIALES) {
      expect(AREAS_INICIALES).toContain(area);
    }
  });
});
