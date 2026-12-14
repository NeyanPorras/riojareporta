import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO } from "@/shared/db/schema";
import {
  direccionDeMiReclamo,
  ESTADO_INICIAL,
  lineaDeMiHistorial,
  esRutaDeFotoDeReclamo,
  MAX_FOTOS,
  mensajeSinUbicacion,
  mensajeUbicacionDelGps,
  PRECISION_SUFICIENTE,
  rutaDeFotoNueva,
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

describe("rutaDeFotoNueva y esRutaDeFotoDeReclamo", () => {
  const UUID = "0b9f6a52-3c1d-4e8f-9a7b-2c4d6e8f0a1b";

  it.each([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
  ] as const)("una foto %s se guarda como reclamos/<uuid>.%s", (tipo, extension) => {
    const ruta = rutaDeFotoNueva(UUID, tipo);

    expect(ruta).toBe(`reclamos/${UUID}.${extension}`);
    expect(esRutaDeFotoDeReclamo(ruta)).toBe(true);
  });

  it.each([
    ["de otra carpeta", `pruebas/${UUID}.jpg`],
    ["con subcarpetas", `reclamos/otra/${UUID}.jpg`],
    ["que sale de la carpeta", `reclamos/../${UUID}.jpg`],
    ["sin un UUID como nombre", "reclamos/foto.jpg"],
    ["con otra extensión", `reclamos/${UUID}.gif`],
    ["con algo después de la extensión", `reclamos/${UUID}.jpg.html`],
    ["con mayúsculas en el nombre", `reclamos/${UUID.toUpperCase()}.jpg`],
  ])("no acepta una ruta %s", (_, ruta) => {
    expect(esRutaDeFotoDeReclamo(ruta)).toBe(false);
  });
});

describe("ESTADO_INICIAL", () => {
  it("todo reclamo empieza en Recibido, que es el único estado en que se puede anular", () => {
    expect(ESTADO_INICIAL).toBe("recibido");
    expect(puedeAnular(ESTADO_INICIAL)).toBe(true);
  });
});

describe("mensajeUbicacionDelGps", () => {
  it.each([5, PRECISION_SUFICIENTE])("con una precisión de %i m, dice que la tomó el GPS", (precision) => {
    expect(mensajeUbicacionDelGps(precision)).toBe("Ubicación tomada por GPS. Mové el pin si hace falta.");
  });

  it("con una precisión peor, avisa que es aproximada y a cuántos metros, para que el vecino revise el pin", () => {
    expect(mensajeUbicacionDelGps(PRECISION_SUFICIENTE + 1)).toBe(
      `Ubicación aproximada (a unos ${PRECISION_SUFICIENTE + 1} m). Revisá el pin y movelo si hace falta.`,
    );
  });

  it("redondea los metros y separa los miles con punto", () => {
    expect(mensajeUbicacionDelGps(1234.6)).toBe(
      "Ubicación aproximada (a unos 1.235 m). Revisá el pin y movelo si hace falta.",
    );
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

describe("direccionDeMiReclamo", () => {
  it("es /mis-reclamos/ con el número del reclamo", () => {
    expect(direccionDeMiReclamo(131)).toBe("/mis-reclamos/131");
  });
});

describe("lineaDeMiHistorial", () => {
  // 13:41 en UTC son las 10:41 en La Rioja (UTC−3).
  const creadoEn = new Date("2026-03-12T13:41:00Z");

  it("muestra el estado y la fecha y hora del cambio, como en el wireframe", () => {
    expect(lineaDeMiHistorial({ estadoNuevo: "recibido", observacion: null, creadoEn })).toBe("Recibido · 12/03/2026 10:41");
  });

  it("agrega la observación del operador, entre comillas", () => {
    expect(lineaDeMiHistorial({ estadoNuevo: "rechazado", observacion: "No es un espacio público", creadoEn })).toBe(
      'Rechazado · 12/03/2026 10:41 · "No es un espacio público"',
    );
  });

  it("no muestra una observación vacía o de solo espacios", () => {
    expect(lineaDeMiHistorial({ estadoNuevo: "en_proceso", observacion: "   ", creadoEn })).toBe("En proceso · 12/03/2026 10:41");
  });
});
