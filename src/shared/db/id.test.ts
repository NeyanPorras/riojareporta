import { describe, expect, it } from "vitest";
import { esIdPosible, MAYOR_ID } from "./id";

describe("esIdPosible (#204)", () => {
  it.each([1, 42, MAYOR_ID])("acepta %s", (id) => {
    expect(esIdPosible(id)).toBe(true);
  });

  it.each([MAYOR_ID + 1, Number.MAX_SAFE_INTEGER, 0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "12", undefined, null])(
    "rechaza %s",
    (id) => {
      expect(esIdPosible(id)).toBe(false);
    },
  );

  it("el tope es el número más grande de una columna `integer` de PostgreSQL", () => {
    expect(MAYOR_ID).toBe(2 ** 31 - 1);
  });
});
