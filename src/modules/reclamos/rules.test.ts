import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO } from "@/shared/db/schema";
import {
  MAX_FOTOS,
  mensajeSinUbicacion,
  puedeAnular,
  TAMANO_MAXIMO_FOTO,
  TIPOS_FOTO_PERMITIDOS,
  validarFotos,
  type FotoAValidar,
} from "./rules";

// Una foto válida: JPG de 300 KB, como queda después de comprimirla en el navegador.
function foto(cambios: Partial<FotoAValidar> = {}): FotoAValidar {
  return { type: "image/jpeg", size: 300 * 1024, ...cambios };
}

function fotos(cantidad: number): FotoAValidar[] {
  return Array.from({ length: cantidad }, () => foto());
}

describe("validarFotos", () => {
  describe("cantidad", () => {
    it("rechaza un reclamo sin fotos", () => {
      expect(validarFotos([])).toEqual({ ok: false, error: "Agregá al menos una foto del problema." });
    });

    it.each([1, 2, 3])("acepta %i foto(s)", (cantidad) => {
      expect(validarFotos(fotos(cantidad))).toEqual({ ok: true });
    });

    it("rechaza 4 fotos", () => {
      expect(validarFotos(fotos(4))).toEqual({
        ok: false,
        error: `Podés subir como máximo ${MAX_FOTOS} fotos.`,
      });
    });
  });

  describe("tipo", () => {
    it.each(TIPOS_FOTO_PERMITIDOS)("acepta %s", (tipo) => {
      expect(validarFotos([foto({ type: tipo })])).toEqual({ ok: true });
    });

    it.each(["image/gif", "image/heic", "image/svg+xml", "application/pdf", "video/mp4", ""])(
      "rechaza el tipo '%s'",
      (tipo) => {
        expect(validarFotos([foto({ type: tipo })])).toEqual({
          ok: false,
          error: "La foto 1 no es una imagen JPG, PNG o WebP.",
        });
      },
    );

    it("indica cuál de las fotos tiene el tipo no permitido", () => {
      const resultado = validarFotos([foto(), foto(), foto({ type: "application/pdf" })]);
      expect(resultado).toEqual({ ok: false, error: "La foto 3 no es una imagen JPG, PNG o WebP." });
    });
  });

  describe("tamaño", () => {
    it("acepta una foto de exactamente 5 MB", () => {
      expect(validarFotos([foto({ size: TAMANO_MAXIMO_FOTO })])).toEqual({ ok: true });
    });

    it("rechaza una foto de más de 5 MB", () => {
      expect(validarFotos([foto({ size: TAMANO_MAXIMO_FOTO + 1 })])).toEqual({
        ok: false,
        error: "La foto 1 supera los 5 MB.",
      });
    });

    it("rechaza una foto vacía", () => {
      expect(validarFotos([foto({ size: 0 })])).toEqual({ ok: false, error: "La foto 1 está vacía." });
    });

    it("indica cuál de las fotos es demasiado grande", () => {
      const resultado = validarFotos([foto(), foto({ size: 20 * 1024 * 1024 })]);
      expect(resultado).toEqual({ ok: false, error: "La foto 2 supera los 5 MB." });
    });
  });

  it("acepta un File del navegador tal cual", () => {
    const archivo = new File([new Uint8Array(1024)], "bache.jpg", { type: "image/jpeg" });
    expect(validarFotos([archivo])).toEqual({ ok: true });
  });
});

describe("puedeAnular", () => {
  it("permite anular un reclamo en estado Recibido", () => {
    expect(puedeAnular("recibido")).toBe(true);
  });

  it.each(["en_proceso", "resuelto", "rechazado", "anulado"] as const)(
    "no permite anular un reclamo en estado %s",
    (estado) => {
      expect(puedeAnular(estado)).toBe(false);
    },
  );

  it("Recibido es el único estado que se puede anular", () => {
    expect(ESTADOS_RECLAMO.filter(puedeAnular)).toEqual(["recibido"]);
  });
});

describe("mensajeSinUbicacion", () => {
  it("si el vecino no dio permiso, se lo dice y le pide marcarla a mano", () => {
    expect(mensajeSinUbicacion(1)).toBe(
      "No tenemos permiso para usar tu ubicación. Tocá el mapa donde está el problema.",
    );
  });

  it.each([
    ["el GPS no encontró la ubicación", 2],
    ["el GPS tardó demasiado", 3],
    ["el navegador no tiene geolocalización", undefined],
  ])("si %s, le pide marcarla a mano", (_, codigo) => {
    expect(mensajeSinUbicacion(codigo)).toBe("No se pudo obtener tu ubicación. Tocá el mapa donde está el problema.");
  });
});
