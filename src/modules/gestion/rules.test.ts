import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO, type EstadoReclamo } from "@/shared/db/schema";
import { estadosSiguientes, puedeCambiarEstado } from "./rules";

// Transiciones que puede hacer un operador (G1). Está escrita a mano, aparte de `rules.ts`,
// para que el test compare contra la decisión y no contra la propia implementación.
const PERMITIDAS: Record<EstadoReclamo, EstadoReclamo[]> = {
  recibido: ["en_proceso", "resuelto", "rechazado"],
  en_proceso: ["resuelto", "rechazado"],
  resuelto: [],
  rechazado: [],
  anulado: [],
};

// Las 25 combinaciones de estado de origen y de destino.
const COMBINACIONES = ESTADOS_RECLAMO.flatMap((desde) => ESTADOS_RECLAMO.map((hacia) => [desde, hacia] as const));

describe("puedeCambiarEstado", () => {
  it.each(COMBINACIONES.filter(([desde, hacia]) => PERMITIDAS[desde].includes(hacia)))(
    "permite pasar de %s a %s",
    (desde, hacia) => {
      expect(puedeCambiarEstado(desde, hacia)).toBe(true);
    },
  );

  it.each(COMBINACIONES.filter(([desde, hacia]) => !PERMITIDAS[desde].includes(hacia)))(
    "rechaza pasar de %s a %s",
    (desde, hacia) => {
      expect(puedeCambiarEstado(desde, hacia)).toBe(false);
    },
  );

  it("cubre las 25 combinaciones: 5 permitidas y 20 rechazadas", () => {
    const permitidas = COMBINACIONES.filter(([desde, hacia]) => puedeCambiarEstado(desde, hacia));
    expect(COMBINACIONES).toHaveLength(25);
    expect(permitidas).toHaveLength(5);
  });

  it("el operador no puede anular: eso lo hace el vecino, con su propia regla (R2)", () => {
    for (const desde of ESTADOS_RECLAMO) expect(puedeCambiarEstado(desde, "anulado")).toBe(false);
  });

  it("dejar el mismo estado no es un cambio", () => {
    for (const estado of ESTADOS_RECLAMO) expect(puedeCambiarEstado(estado, estado)).toBe(false);
  });
});

describe("estadosSiguientes", () => {
  it.each(ESTADOS_RECLAMO)("desde %s ofrece solo los estados permitidos, en el orden de los estados", (desde) => {
    expect(estadosSiguientes(desde)).toEqual(PERMITIDAS[desde]);
  });

  it("resuelto, rechazado y anulado son finales: no ofrecen ningún estado", () => {
    expect(estadosSiguientes("resuelto")).toEqual([]);
    expect(estadosSiguientes("rechazado")).toEqual([]);
    expect(estadosSiguientes("anulado")).toEqual([]);
  });
});
