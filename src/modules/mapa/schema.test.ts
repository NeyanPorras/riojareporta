import { describe, expect, it } from "vitest";
import { esquemaIdDeReclamo } from "./schema";

describe("esquemaIdDeReclamo", () => {
  it("acepta un número de reclamo entero y positivo", () => {
    expect(esquemaIdDeReclamo.safeParse(128).success).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53, "128", null, undefined])(
    "rechaza %s",
    (valor) => {
      const resultado = esquemaIdDeReclamo.safeParse(valor);
      expect(resultado.success).toBe(false);
      expect(resultado.error?.issues[0].message).toBe("Ese reclamo no existe.");
    },
  );
});
