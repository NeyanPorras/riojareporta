import { describe, expect, it } from "vitest";
import { cn } from "@/shared/ui/utils";

describe("cn", () => {
  it("une las clases recibidas", () => {
    expect(cn("p-2", "text-sm")).toBe("p-2 text-sm");
  });

  it("ignora los valores falsos, para aplicar clases según una condición", () => {
    const desactivado = false;
    expect(cn("p-2", desactivado && "opacity-50")).toBe("p-2");
  });

  it("si dos clases de Tailwind chocan, deja la última", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});
