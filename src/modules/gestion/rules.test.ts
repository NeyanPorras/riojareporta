import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO, type EstadoReclamo } from "@/shared/db/schema";
import {
  direccionDeLaGestion,
  estadosSiguientes,
  fechaDeLaBandeja,
  LARGO_MAXIMO_DEL_NOMBRE,
  puedeCambiarEstado,
  validarCategoria,
} from "./rules";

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

describe("direccionDeLaGestion", () => {
  it("lleva a la gestión del reclamo, dentro de la bandeja", () => {
    expect(direccionDeLaGestion(128)).toBe("/bandeja/128");
  });
});

describe("fechaDeLaBandeja", () => {
  it("muestra día, mes y año", () => {
    expect(fechaDeLaBandeja(new Date("2026-03-12T15:00:00Z"))).toBe("12/03/2026");
  });

  it("usa la hora de La Rioja: un reclamo de las 22 h del 11 sigue siendo del 11", () => {
    // 01:00 UTC del 12 son las 22:00 del 11 en La Rioja (UTC-3).
    expect(fechaDeLaBandeja(new Date("2026-03-12T01:00:00Z"))).toBe("11/03/2026");
  });
});

describe("validarCategoria", () => {
  it("acepta un nombre y un área, y guarda el nombre sin espacios de más", () => {
    expect(validarCategoria({ nombre: "  Semáforo   roto ", areaId: "3" })).toEqual({
      ok: true,
      nombre: "Semáforo roto",
      areaId: 3,
    });
  });

  it("pide el nombre si está vacío o tiene solo espacios", () => {
    for (const nombre of ["", "   ", null, undefined]) {
      expect(validarCategoria({ nombre, areaId: "1" })).toEqual({
        ok: false,
        errores: { nombre: "Escribí el nombre de la categoría." },
      });
    }
  });

  it(`acepta hasta ${LARGO_MAXIMO_DEL_NOMBRE} caracteres de nombre, sin contar los espacios de más`, () => {
    const justo = "a".repeat(LARGO_MAXIMO_DEL_NOMBRE);
    expect(validarCategoria({ nombre: `  ${justo}  `, areaId: "1" })).toMatchObject({ ok: true, nombre: justo });
    expect(validarCategoria({ nombre: `${justo}b`, areaId: "1" })).toEqual({
      ok: false,
      errores: { nombre: `El nombre puede tener hasta ${LARGO_MAXIMO_DEL_NOMBRE} caracteres.` },
    });
  });

  it("pide el área si falta o no es un número de área", () => {
    for (const areaId of ["", "0", "-1", "1.5", "2a", " 2", "1234567890", null, 2]) {
      expect(validarCategoria({ nombre: "Bache", areaId })).toEqual({
        ok: false,
        errores: { areaId: "Elegí el área que atiende la categoría." },
      });
    }
  });

  it("si faltan las dos cosas, avisa las dos", () => {
    expect(validarCategoria({ nombre: "", areaId: "" })).toEqual({
      ok: false,
      errores: { nombre: "Escribí el nombre de la categoría.", areaId: "Elegí el área que atiende la categoría." },
    });
  });
});
