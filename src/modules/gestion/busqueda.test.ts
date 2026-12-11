import { describe, expect, it } from "vitest";
import {
  LARGO_MAXIMO_DE_LA_BUSQUEDA,
  LETRAS_A_CAMBIAR,
  LETRAS_CAMBIADAS,
  patronDeLaBusqueda,
  textoDeLaBusqueda,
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

  it("cada letra cambia a su vocal sin tilde, en minúscula, y la Ñ a ñ", () => {
    expect(LETRAS_A_CAMBIAR).toHaveLength(LETRAS_CAMBIADAS.length);
    const esperada = (letra: string) =>
      letra === "Ñ" ? "ñ" : letra.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    expect(Array.from(LETRAS_A_CAMBIAR, esperada).join("")).toBe(LETRAS_CAMBIADAS);
    expect(LETRAS_CAMBIADAS).toMatch(/^[aeiouñ]+$/);
  });

  it("están las mayúsculas de cada vocal con tilde, para una base que no las pasa a minúscula", () => {
    const minusculas = Array.from(LETRAS_A_CAMBIAR).filter((letra) => letra === letra.toLowerCase());
    for (const letra of minusculas) expect(LETRAS_A_CAMBIAR).toContain(letra.toUpperCase());
    expect(LETRAS_A_CAMBIAR).toContain("Ñ");
  });
});
