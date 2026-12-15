import { Construction, Lightbulb, MapPin, Trash2, TreeDeciduous } from "lucide-react";
import { describe, expect, it } from "vitest";
import { iconoDeCategoria } from "./icono-de-categoria";

describe("iconoDeCategoria", () => {
  it("elige el ícono de las categorías de la Municipalidad", () => {
    expect(iconoDeCategoria("Bache")).toBe(Construction);
    expect(iconoDeCategoria("Alumbrado")).toBe(Lightbulb);
    expect(iconoDeCategoria("Basural")).toBe(Trash2);
    expect(iconoDeCategoria("Poda")).toBe(TreeDeciduous);
  });

  it("no distingue mayúsculas ni tildes", () => {
    expect(iconoDeCategoria("ÁRBOL CAÍDO")).toBe(TreeDeciduous);
    expect(iconoDeCategoria("Luminaria apagada")).toBe(Lightbulb);
  });

  it("usa el pin para una categoría que no conoce", () => {
    expect(iconoDeCategoria("Ruidos molestos")).toBe(MapPin);
  });

  // Casos de la revisión del #233: antes se buscaban pedazos en cualquier parte del nombre.
  it("compara el comienzo de cada palabra, no pedazos sueltos", () => {
    expect(iconoDeCategoria("Mascota perdida")).toBe(MapPin);
    expect(iconoDeCategoria("Juegos rotos en la plaza")).toBe(MapPin);
    expect(iconoDeCategoria("Basura en la esquina")).toBe(Trash2);
  });

  it("elige por la primera palabra que reconoce", () => {
    expect(iconoDeCategoria("Árbol caído en la calle")).toBe(TreeDeciduous);
    expect(iconoDeCategoria("Calle rota")).toBe(Construction);
  });
});
