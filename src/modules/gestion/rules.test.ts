import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO, type EstadoReclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import {
  avisoDeBandejaVacia,
  direccionDeLaGestion,
  ESTADOS_DE_LA_BANDEJA,
  estadosSiguientes,
  fechaDeLaBandeja,
  filtroDeLaBandeja,
  fechaYHoraDelHistorial,
  LARGO_MAXIMO_DE_LA_OBSERVACION,
  LARGO_MAXIMO_DEL_NOMBRE,
  LARGO_MAXIMO_DEL_NOMBRE_DE_AREA,
  lineaDelHistorial,
  puedeCambiarEstado,
  textoDeAdhesionesDeLaGestion,
  validarArea,
  validarAltaDeOperador,
  validarAreaDeOperador,
  validarCambioDeEstado,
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

describe("filtroDeLaBandeja", () => {
  const categorias = [{ id: 3 }, { id: 7 }];

  it("sin parámetros, no filtra", () => {
    expect(filtroDeLaBandeja({}, categorias)).toStrictEqual({});
  });

  it("toma el estado y la categoría de la dirección", () => {
    expect(filtroDeLaBandeja({ estado: "en_proceso", categoria: "7" }, categorias)).toStrictEqual({
      estado: "en_proceso",
      categoriaId: 7,
    });
  });

  it("toma lo que se busca de la dirección, sin espacios de más", () => {
    expect(filtroDeLaBandeja({ buscar: "  San   Martín " }, categorias)).toStrictEqual({ direccion: "San Martín" });
    expect(filtroDeLaBandeja({ estado: "recibido", categoria: "3", buscar: "Bolívar" }, categorias)).toStrictEqual({
      estado: "recibido",
      categoriaId: 3,
      direccion: "Bolívar",
    });
  });

  it("una búsqueda vacía o de solo espacios no filtra", () => {
    for (const buscar of ["", "   ", ["", "Bolívar"]]) {
      expect(filtroDeLaBandeja({ buscar }, categorias)).toStrictEqual({});
    }
  });

  it("ignora un estado que no existe, y anulado, que no aparece en la bandeja", () => {
    for (const estado of ["cerrado", "", "ANULADO", "anulado"]) {
      expect(filtroDeLaBandeja({ estado }, categorias)).toStrictEqual({});
    }
  });

  it("ignora una categoría que no es de la bandeja, por ejemplo de otra área", () => {
    for (const categoria of ["5", "7abc", "-3", "3.0", ""]) {
      expect(filtroDeLaBandeja({ categoria }, categorias)).toStrictEqual({});
    }
  });

  it("si el parámetro se repite, usa el primero", () => {
    expect(
      filtroDeLaBandeja({ estado: ["resuelto", "recibido"], categoria: ["3", "7"], buscar: ["Bolívar", "Rivadavia"] }, categorias),
    ).toStrictEqual({ estado: "resuelto", categoriaId: 3, direccion: "Bolívar" });
  });
});

describe("ESTADOS_DE_LA_BANDEJA", () => {
  it("son todos los estados menos anulado, en el orden del reclamo", () => {
    expect(ESTADOS_DE_LA_BANDEJA).toStrictEqual(ESTADOS_RECLAMO.filter((estado) => estado !== "anulado"));
    expect(ESTADOS_DE_LA_BANDEJA).toStrictEqual(["recibido", "en_proceso", "resuelto", "rechazado"]);
  });
});

describe("avisoDeBandejaVacia", () => {
  it("sin filtros, dice que no hay reclamos en la bandeja", () => {
    expect(avisoDeBandejaVacia({})).toBe("No hay reclamos en la bandeja.");
  });

  it("con algún filtro, dice que no hay reclamos con esos filtros", () => {
    expect(avisoDeBandejaVacia({ estado: "rechazado" })).toBe("No hay reclamos con estos filtros.");
    expect(avisoDeBandejaVacia({ categoriaId: 3 })).toBe("No hay reclamos con estos filtros.");
    expect(avisoDeBandejaVacia({ direccion: "Bolívar" })).toBe("No hay reclamos con estos filtros.");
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

describe("validarArea", () => {
  it("acepta un nombre y lo guarda sin espacios de más", () => {
    expect(validarArea({ nombre: "  Dirección   de Tránsito " })).toEqual({ ok: true, nombre: "Dirección de Tránsito" });
  });

  it("pide el nombre si está vacío, tiene solo espacios o no es texto", () => {
    for (const nombre of ["", "   ", null, undefined, 3]) {
      expect(validarArea({ nombre })).toEqual({ ok: false, errores: { nombre: "Escribí el nombre del área." } });
    }
  });

  it(`acepta hasta ${LARGO_MAXIMO_DEL_NOMBRE_DE_AREA} caracteres de nombre, sin contar los espacios de más`, () => {
    const justo = "a".repeat(LARGO_MAXIMO_DEL_NOMBRE_DE_AREA);
    expect(validarArea({ nombre: `  ${justo}  ` })).toEqual({ ok: true, nombre: justo });
    expect(validarArea({ nombre: `${justo}b` })).toEqual({
      ok: false,
      errores: { nombre: `El nombre puede tener hasta ${LARGO_MAXIMO_DEL_NOMBRE_DE_AREA} caracteres.` },
    });
  });
});

describe("fechaYHoraDelHistorial", () => {
  it("muestra el día y la hora de La Rioja, en 24 horas", () => {
    // 13:41 en UTC son las 10:41 en La Rioja (UTC−3).
    expect(fechaYHoraDelHistorial(new Date("2026-03-12T13:41:00Z"))).toBe("12/03/2026 10:41");
    expect(fechaYHoraDelHistorial(new Date("2026-03-13T02:05:00Z"))).toBe("12/03/2026 23:05");
  });
});

describe("lineaDelHistorial", () => {
  const recibido = {
    estadoAnterior: null,
    estadoNuevo: "recibido" as const,
    observacion: null,
    creadoEn: new Date("2026-03-12T13:41:00Z"),
    quien: { nombre: "Vecina de La Rioja", rol: "vecino" as const },
  };

  it("el registro de cuando se hizo el reclamo dice el estado y la fecha, sin nombrar al vecino", () => {
    expect(lineaDelHistorial(recibido)).toBe("Recibido · 12/03/2026 10:41");
  });

  it("un cambio de estado dice quién lo hizo y, si la hay, la observación entre comillas", () => {
    expect(
      lineaDelHistorial({
        estadoAnterior: "recibido",
        estadoNuevo: "en_proceso",
        observacion: "Se asignó cuadrilla",
        creadoEn: new Date("2026-03-13T12:12:00Z"),
        quien: { nombre: "J. Pérez", rol: "operador" },
      }),
    ).toBe('En proceso · 13/03/2026 09:12 · operador J. Pérez · "Se asignó cuadrilla"');
  });

  it("sin observación, o con una vacía, no muestra las comillas", () => {
    for (const observacion of [null, "", "   "]) {
      expect(
        lineaDelHistorial({
          estadoAnterior: "en_proceso",
          estadoNuevo: "resuelto",
          observacion,
          creadoEn: new Date("2026-03-14T15:00:00Z"),
          quien: { nombre: "Ana Gómez", rol: "administrador" },
        }),
      ).toBe("Resuelto · 14/03/2026 12:00 · administrador Ana Gómez");
    }
  });
});

describe("textoDeAdhesionesDeLaGestion", () => {
  it("dice cuántos vecinos adhirieron, como en el encabezado del wireframe", () => {
    expect(textoDeAdhesionesDeLaGestion(0)).toBe("Sin adhesiones");
    expect(textoDeAdhesionesDeLaGestion(1)).toBe("1 adhesión");
    expect(textoDeAdhesionesDeLaGestion(12)).toBe("12 adhesiones");
  });
});

describe("validarCambioDeEstado", () => {
  it("acepta un cambio permitido sin observación, y la guarda vacía", () => {
    expect(validarCambioDeEstado("recibido", { estado: "en_proceso", observacion: "" })).toEqual({
      ok: true,
      hacia: "en_proceso",
      observacion: null,
    });
    expect(validarCambioDeEstado("en_proceso", { estado: "resuelto", observacion: "   " })).toEqual({
      ok: true,
      hacia: "resuelto",
      observacion: null,
    });
  });

  it("guarda la observación sin espacios al principio ni al final", () => {
    expect(validarCambioDeEstado("recibido", { estado: "en_proceso", observacion: "  Se asignó cuadrilla \n" })).toEqual({
      ok: true,
      hacia: "en_proceso",
      observacion: "Se asignó cuadrilla",
    });
  });

  it("para rechazar, exige la observación con el motivo", () => {
    const error = { ok: false, errores: { observacion: "Para rechazar el reclamo, escribí el motivo." } };
    expect(validarCambioDeEstado("recibido", { estado: "rechazado", observacion: "" })).toEqual(error);
    expect(validarCambioDeEstado("en_proceso", { estado: "rechazado", observacion: " \n " })).toEqual(error);
    expect(validarCambioDeEstado("recibido", { estado: "rechazado", observacion: "No es vía pública." })).toEqual({
      ok: true,
      hacia: "rechazado",
      observacion: "No es vía pública.",
    });
  });

  it("no acepta un estado al que no se puede pasar, ni uno que no existe", () => {
    const error = { ok: false, errores: { estado: "Elegí uno de los estados de la lista." } };
    expect(validarCambioDeEstado("recibido", { estado: "recibido", observacion: "" })).toEqual(error);
    expect(validarCambioDeEstado("en_proceso", { estado: "recibido", observacion: "" })).toEqual(error);
    expect(validarCambioDeEstado("recibido", { estado: "anulado", observacion: "" })).toEqual(error);
    expect(validarCambioDeEstado("recibido", { estado: "cerrado", observacion: "" })).toEqual(error);
    expect(validarCambioDeEstado("recibido", { estado: undefined, observacion: "" })).toEqual(error);
  });

  it("en un estado final, avisa que ya no se puede cambiar", () => {
    for (const desde of ["resuelto", "rechazado", "anulado"] as const) {
      expect(validarCambioDeEstado(desde, { estado: "en_proceso", observacion: "" })).toEqual({
        ok: false,
        errores: { estado: `Este reclamo ya está ${NOMBRE_DEL_ESTADO[desde]}: su estado no se puede cambiar.` },
      });
    }
  });

  it(`admite una observación de hasta ${LARGO_MAXIMO_DE_LA_OBSERVACION} caracteres`, () => {
    const justa = "a".repeat(LARGO_MAXIMO_DE_LA_OBSERVACION);
    expect(validarCambioDeEstado("recibido", { estado: "en_proceso", observacion: justa })).toMatchObject({ ok: true });
    expect(validarCambioDeEstado("recibido", { estado: "en_proceso", observacion: justa + "a" })).toEqual({
      ok: false,
      errores: { observacion: `La observación puede tener hasta ${LARGO_MAXIMO_DE_LA_OBSERVACION} caracteres.` },
    });
  });

  it("si el estado y la observación están mal, avisa de los dos", () => {
    expect(validarCambioDeEstado("recibido", { estado: "cerrado", observacion: "a".repeat(501) })).toEqual({
      ok: false,
      errores: {
        estado: "Elegí uno de los estados de la lista.",
        observacion: `La observación puede tener hasta ${LARGO_MAXIMO_DE_LA_OBSERVACION} caracteres.`,
      },
    });
  });
});

describe("validarAltaDeOperador", () => {
  it("guarda el correo sin espacios y en minúsculas, y el número de área", () => {
    expect(validarAltaDeOperador({ correo: "  Juana.Perez@Ejemplo.COM ", areaId: "3" })).toEqual({
      ok: true,
      correo: "juana.perez@ejemplo.com",
      areaId: 3,
    });
  });

  it.each([undefined, "", "   "])("pide el correo si falta (%j)", (correo) => {
    expect(validarAltaDeOperador({ correo, areaId: "3" })).toEqual({
      ok: false,
      errores: { correo: "Escribí el correo con el que se registró el usuario." },
    });
  });

  it.each(["juana", "juana@", "@ejemplo.com", "juana@ejemplo", "jua na@ejemplo.com"])(
    "rechaza un correo que no tiene la forma nombre@ejemplo.com (%s)",
    (correo) => {
      expect(validarAltaDeOperador({ correo, areaId: "3" })).toEqual({
        ok: false,
        errores: { correo: "Escribí un correo válido, como nombre@ejemplo.com." },
      });
    },
  );

  it("si faltan el correo y el área, avisa de los dos", () => {
    expect(validarAltaDeOperador({ correo: "", areaId: "" })).toEqual({
      ok: false,
      errores: {
        correo: "Escribí el correo con el que se registró el usuario.",
        areaId: "Elegí el área del operador.",
      },
    });
  });
});

describe("validarAreaDeOperador", () => {
  it("acepta un número de área", () => {
    expect(validarAreaDeOperador({ areaId: "12" })).toEqual({ ok: true, areaId: 12 });
  });

  it.each([undefined, "", "0", "-1", "1.5", "abc", "1234567890"])("rechaza un área que no es un número de área (%j)", (areaId) => {
    expect(validarAreaDeOperador({ areaId })).toEqual({ ok: false, errores: { areaId: "Elegí el área del operador." } });
  });
});
