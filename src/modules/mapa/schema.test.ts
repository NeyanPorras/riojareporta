import { describe, expect, it } from "vitest";
import { esquemaConsultaDeCercanos, esquemaIdDeReclamo } from "./schema";

describe("esquemaIdDeReclamo", () => {
  it("acepta un número de reclamo entero y positivo, hasta el mayor que entra en la base", () => {
    expect(esquemaIdDeReclamo.safeParse(128).success).toBe(true);
    expect(esquemaIdDeReclamo.safeParse(2_147_483_647).success).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2_147_483_648, 2 ** 53, "128", null, undefined])(
    "rechaza %s",
    (valor) => {
      const resultado = esquemaIdDeReclamo.safeParse(valor);
      expect(resultado.success).toBe(false);
      expect(resultado.error?.issues[0].message).toBe("Ese reclamo no existe.");
    },
  );
});

describe("esquemaConsultaDeCercanos", () => {
  const valida = { ubicacion: { latitud: -29.4131, longitud: -66.8558 }, categoriaId: 3 };

  it("acepta una ubicación GPS y una categoría", () => {
    expect(esquemaConsultaDeCercanos.safeParse(valida)).toMatchObject({ success: true, data: valida });
  });

  it.each([
    ["una latitud fuera de rango", { ...valida, ubicacion: { latitud: -91, longitud: -66.8 } }],
    ["una longitud fuera de rango", { ...valida, ubicacion: { latitud: -29.4, longitud: 181 } }],
    ["una coordenada que no es un número", { ...valida, ubicacion: { latitud: Number.NaN, longitud: -66.8 } }],
    ["sin ubicación", { categoriaId: 3 }],
    ["una categoría que no es un entero positivo", { ...valida, categoriaId: 0 }],
    ["una categoría con decimales", { ...valida, categoriaId: 1.5 }],
    ["una categoría más grande que la columna", { ...valida, categoriaId: 2_147_483_648 }],
  ])("rechaza %s", (_caso, valor) => {
    expect(esquemaConsultaDeCercanos.safeParse(valor).success).toBe(false);
  });
});
