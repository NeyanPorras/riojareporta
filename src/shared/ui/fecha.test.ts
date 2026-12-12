import { describe, expect, it } from "vitest";
import { fechaDelReclamo } from "./fecha";

describe("fechaDelReclamo", () => {
  it("muestra día, mes y año", () => {
    expect(fechaDelReclamo(new Date("2026-03-12T15:00:00Z"))).toBe("12/03/2026");
  });

  it("usa la hora de La Rioja: un reclamo de las 22 h del 11 sigue siendo del 11", () => {
    // 01:00 UTC del 12 son las 22:00 del 11 en La Rioja (UTC-3).
    expect(fechaDelReclamo(new Date("2026-03-12T01:00:00Z"))).toBe("11/03/2026");
  });
});
