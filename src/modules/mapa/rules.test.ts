import { describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO } from "@/shared/db/schema";
import {
  avisoSinReclamos,
  botonDeAdhesion,
  categoriaDelFiltro,
  direccionDelDetalle,
  direccionDelFiltro,
  idDelDetalle,
  marcadorDeReclamo,
  motivoParaNoAdherir,
  NOMBRE_DEL_ESTADO,
  textoDeAdhesiones,
  textoDelAvisoCercano,
  type VisitanteDelDetalle,
} from "./rules";

describe("marcadorDeReclamo", () => {
  const reclamo = {
    id: 12,
    ubicacion: { x: -66.8558, y: -29.4131 },
    estado: "en_proceso",
    categoriaId: 1,
    categoria: "Bache",
  } as const;

  it("pone el pin en la ubicación del reclamo, con la longitud primero como pide MapLibre", () => {
    expect(marcadorDeReclamo(reclamo).posicion).toEqual([-66.8558, -29.4131]);
  });

  it("al tocarlo abre el detalle del reclamo", () => {
    expect(marcadorDeReclamo(reclamo).href).toBe("/reclamos/12");
    expect(direccionDelDetalle(12)).toBe("/reclamos/12");
  });

  it("tiene una etiqueta con el número, la categoría y el estado", () => {
    expect(marcadorDeReclamo(reclamo)).toMatchObject({ id: 12, etiqueta: "Reclamo 12: Bache, En proceso" });
  });

  it("tiene el color de su estado (#231)", () => {
    expect(marcadorDeReclamo(reclamo).color).toBe("var(--estado-en-proceso)");
  });
});

describe("NOMBRE_DEL_ESTADO", () => {
  it("tiene un nombre para cada estado", () => {
    for (const estado of ESTADOS_RECLAMO) expect(NOMBRE_DEL_ESTADO[estado]).toMatch(/^[A-Z]/);
  });
});

describe("idDelDetalle", () => {
  it("lee el número de reclamo de la dirección", () => {
    expect(idDelDetalle("12")).toBe(12);
    expect(idDelDetalle("2147483647")).toBe(2_147_483_647);
  });

  it("no acepta lo que no puede ser un número de reclamo", () => {
    for (const valor of ["", "abc", "12a", "-3", "1.5", " 12", "0", "1e3", "2147483648", "99999999999999999999"]) {
      expect(idDelDetalle(valor), valor).toBeUndefined();
    }
  });
});

describe("textoDeAdhesiones", () => {
  it("dice cuántos vecinos adhirieron, en singular o plural", () => {
    expect(textoDeAdhesiones(0)).toBe("Todavía nadie adhirió");
    expect(textoDeAdhesiones(1)).toBe("1 vecino adhirió");
    expect(textoDeAdhesiones(3)).toBe("3 vecinos adhirieron");
  });
});

describe("categoriaDelFiltro", () => {
  const categorias = [{ id: 1 }, { id: 3 }];

  it("devuelve la categoría elegida en la dirección", () => {
    expect(categoriaDelFiltro("3", categorias)).toBe(3);
  });

  it("sin categoría en la dirección, muestra todas", () => {
    expect(categoriaDelFiltro(undefined, categorias)).toBeUndefined();
  });

  it.each([
    ["una categoría que no existe o está desactivada", "2"],
    ["algo que no es un número", "bache"],
    ["un número con otros caracteres", "3abc"],
    ["un número con decimales", "1.5"],
    ["un texto vacío", ""],
  ])("con %s, muestra todas", (_caso, valor) => {
    expect(categoriaDelFiltro(valor, categorias)).toBeUndefined();
  });

  it("si la categoría aparece repetida en la dirección, toma la primera", () => {
    expect(categoriaDelFiltro(["1", "3"], categorias)).toBe(1);
  });
});

describe("direccionDelFiltro", () => {
  it("con una categoría, la pone en la dirección del mapa", () => {
    expect(direccionDelFiltro(3)).toBe("/?categoria=3");
  });

  it("sin categoría, es la dirección del mapa con todos los reclamos", () => {
    expect(direccionDelFiltro(undefined)).toBe("/");
  });
});

describe("avisoSinReclamos", () => {
  it("con una categoría elegida, dice que no hay reclamos de esa categoría", () => {
    expect(avisoSinReclamos("Poda")).toBe("No hay reclamos de Poda.");
  });

  it("sin categoría elegida, dice que todavía no hay reclamos", () => {
    expect(avisoSinReclamos(undefined)).toBe("Todavía no hay reclamos.");
  });
});

describe("motivoParaNoAdherir", () => {
  const puede = { estado: "recibido", esAutor: false, yaAdhirio: false } as const;

  it("deja adherir a un reclamo ajeno, recibido o en proceso, al que el vecino todavía no adhirió", () => {
    expect(motivoParaNoAdherir(puede)).toBeUndefined();
    expect(motivoParaNoAdherir({ ...puede, estado: "en_proceso" })).toBeUndefined();
  });

  it("rechaza una segunda adhesión del mismo vecino", () => {
    expect(motivoParaNoAdherir({ ...puede, yaAdhirio: true })).toBe("Ya adheriste a este reclamo.");
  });

  it("no deja adherir al propio reclamo", () => {
    expect(motivoParaNoAdherir({ ...puede, esAutor: true })).toBe("No podés adherir a tu propio reclamo.");
  });

  it.each(["resuelto", "rechazado", "anulado"] as const)("no deja adherir a un reclamo %s", (estado) => {
    expect(motivoParaNoAdherir({ ...puede, estado })).toBe(
      "Solo se puede adherir a un reclamo recibido o en proceso.",
    );
  });

  it("cubre todos los estados: solo recibido y en proceso aceptan adhesiones", () => {
    const aceptan = ESTADOS_RECLAMO.filter((estado) => motivoParaNoAdherir({ ...puede, estado }) === undefined);
    expect(aceptan).toStrictEqual(["recibido", "en_proceso"]);
  });
});

describe("botonDeAdhesion", () => {
  const vecino: VisitanteDelDetalle = { rol: "vecino", esAutor: false, yaAdhirio: false };

  it("a un vecino que puede adherir le muestra el botón sin marcar", () => {
    expect(botonDeAdhesion("recibido", vecino)).toEqual({ tipo: "adherir", adherido: false });
    expect(botonDeAdhesion("en_proceso", vecino)).toEqual({ tipo: "adherir", adherido: false });
  });

  it("a un vecino que ya adhirió le muestra el botón marcado, aunque el reclamo ya no acepte adhesiones", () => {
    for (const estado of ESTADOS_RECLAMO) {
      expect(botonDeAdhesion(estado, { ...vecino, yaAdhirio: true })).toEqual({ tipo: "adherir", adherido: true });
    }
  });

  it("a quien hizo el reclamo le explica por qué no puede adherir", () => {
    expect(botonDeAdhesion("recibido", { ...vecino, esAutor: true })).toEqual({
      tipo: "aviso",
      mensaje: "No podés adherir a tu propio reclamo.",
    });
  });

  it("sin sesión, invita a ingresar solo si el reclamo acepta adhesiones", () => {
    expect(botonDeAdhesion("recibido", undefined)).toEqual({ tipo: "ingresar" });
    expect(botonDeAdhesion("en_proceso", undefined)).toEqual({ tipo: "ingresar" });
    for (const estado of ["resuelto", "rechazado", "anulado"] as const) {
      expect(botonDeAdhesion(estado, undefined)).toEqual({ tipo: "ninguno" });
    }
  });

  it("en un reclamo resuelto, rechazado o anulado no muestra el botón", () => {
    for (const estado of ["resuelto", "rechazado", "anulado"] as const) {
      expect(botonDeAdhesion(estado, vecino)).toEqual({ tipo: "ninguno" });
      expect(botonDeAdhesion(estado, { ...vecino, esAutor: true })).toEqual({ tipo: "ninguno" });
    }
  });

  it("al personal de la Municipalidad no le muestra el botón: solo adhieren los vecinos", () => {
    for (const rol of ["operador", "administrador"] as const) {
      expect(botonDeAdhesion("recibido", { ...vecino, rol })).toEqual({ tipo: "ninguno" });
    }
  });
});

describe("textoDelAvisoCercano", () => {
  it("dice la categoría en minúscula y la distancia en metros enteros, como el wireframe", () => {
    expect(textoDelAvisoCercano("Bache", 25)).toBe("Ya hay un reclamo de bache a 25 m.");
    expect(textoDelAvisoCercano("Semáforo", 12.4)).toBe("Ya hay un reclamo de semáforo a 12 m.");
    expect(textoDelAvisoCercano("Alumbrado", 29.6)).toBe("Ya hay un reclamo de alumbrado a 30 m.");
  });

  it("a menos de un metro dice que está en el mismo lugar", () => {
    expect(textoDelAvisoCercano("Bache", 0)).toBe("Ya hay un reclamo de bache en el mismo lugar.");
    expect(textoDelAvisoCercano("Bache", 0.4)).toBe("Ya hay un reclamo de bache en el mismo lugar.");
  });
});
