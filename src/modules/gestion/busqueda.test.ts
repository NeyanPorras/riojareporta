import { describe, expect, it } from "vitest";
import {
  LARGO_MAXIMO_DE_LA_BUSQUEDA,
  patronDeLaBusqueda,
  textoDeLaBusqueda,
  VOCALES_CON_TILDE,
  VOCALES_SIN_TILDE,
} from "./busqueda";

describe("textoDeLaBusqueda", () => {
  it("saca los espacios del principio, del final y los repetidos", () => {
    expect(textoDeLaBusqueda("  San   Martín  ")).toBe("San Martín");
  });

  it("sin nada escrito, o solo espacios, no busca", () => {
    for (const texto of ["", "   ", "\t\n"]) expect(textoDeLaBusqueda(texto)).toBeUndefined();
  });

  it(`corta en ${LARGO_MAXIMO_DE_LA_BUSQUEDA} caracteres, sin dejar un espacio al final`, () => {
    const largo = `${"a".repeat(LARGO_MAXIMO_DE_LA_BUSQUEDA - 1)} b`;
    expect(textoDeLaBusqueda(largo)).toBe("a".repeat(LARGO_MAXIMO_DE_LA_BUSQUEDA - 1));
    expect(textoDeLaBusqueda("b".repeat(LARGO_MAXIMO_DE_LA_BUSQUEDA + 5))).toHaveLength(LARGO_MAXIMO_DE_LA_BUSQUEDA);
  });
});

describe("patronDeLaBusqueda", () => {
  it("busca en cualquier parte, en minúsculas y sin tildes", () => {
    expect(patronDeLaBusqueda("Av. SAN Martín")).toBe("%av. san martin%");
    expect(patronDeLaBusqueda("Güemes Ángel")).toBe("%guemes angel%");
  });

  it("no cambia la ñ, que es otra letra", () => {
    expect(patronDeLaBusqueda("Ñandú")).toBe("%ñandu%");
  });

  it("busca %, _ y \\ como letras, no como comodines de like", () => {
    expect(patronDeLaBusqueda("100%")).toBe("%100\\%%");
    expect(patronDeLaBusqueda("calle_1")).toBe("%calle\\_1%");
    expect(patronDeLaBusqueda("a\\b")).toBe("%a\\\\b%");
  });

  it("cada vocal con tilde tiene su vocal sin tilde", () => {
    expect(VOCALES_CON_TILDE).toHaveLength(VOCALES_SIN_TILDE.length);
    expect(VOCALES_SIN_TILDE).toMatch(/^[aeiou]+$/);
    expect(VOCALES_CON_TILDE.normalize("NFD").replace(/\p{Diacritic}/gu, "")).toBe(VOCALES_SIN_TILDE);
  });
});
