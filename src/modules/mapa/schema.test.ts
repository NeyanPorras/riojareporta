import { describe, expect, it } from "vitest";
import { esquemaIdDeReclamo } from "./schema";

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
