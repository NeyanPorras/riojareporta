import { describe, expect, it } from "vitest";
import { avisoDeEspera, esperaParaCambiarElNombre, problemaDelNombre } from "./nombre";

describe("problemaDelNombre", () => {
  it.each(["Ana Pérez", "Ñ", "José 2", "李", "a".repeat(60), `  ${"a".repeat(60)}  `])("acepta %j", (nombre) => {
    expect(problemaDelNombre(nombre)).toBeNull();
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
    ["un espacio de ancho cero", "\u200B"],
    ["solo signos", "..."],
  ])("rechaza un nombre sin letras: %s", (_caso, nombre) => {
    expect(problemaDelNombre(nombre)).toBe("Escribí tu nombre.");
  });

  it("rechaza más de 60 letras", () => {
    expect(problemaDelNombre("a".repeat(61))).toBe("El nombre puede tener hasta 60 letras.");
  });
});

describe("esperaParaCambiarElNombre", () => {
  const CAMBIO = new Date("2026-12-24T18:30:00Z");
  const PLAZO = new Date("2027-01-23T18:30:00Z");

  it("el primer cambio es libre", () => {
    expect(esperaParaCambiarElNombre(null)).toBeNull();
    expect(esperaParaCambiarElNombre(undefined)).toBeNull();
  });

  it("hasta que pasan 30 días, dice desde cuándo se puede", () => {
    expect(esperaParaCambiarElNombre(CAMBIO, CAMBIO)).toEqual(PLAZO);
    expect(esperaParaCambiarElNombre(CAMBIO, new Date(PLAZO.getTime() - 1))).toEqual(PLAZO);
  });

  it("a los 30 días justos ya se puede", () => {
    expect(esperaParaCambiarElNombre(CAMBIO, PLAZO)).toBeNull();
  });

  it("el aviso lleva la fecha y la hora de La Rioja", () => {
    expect(avisoDeEspera(PLAZO)).toBe("Podés volver a cambiar tu nombre desde el 23/01/2027 15:30.");
  });
});
