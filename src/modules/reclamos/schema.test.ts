import { describe, expect, it } from "vitest";
import { esquemaNuevoReclamo, LARGO_MAXIMO_DESCRIPCION, LARGO_MAXIMO_DIRECCION } from "./schema";

const VALIDO = {
  categoriaId: 1,
  fotos: ["https://almacenamiento/publica/reclamos/foto.jpg"],
  ubicacion: { latitud: -29.4131, longitud: -66.8558 },
};

// El primer mensaje de error, que es el que la acción le muestra al vecino.
function mensaje(datos: unknown) {
  const resultado = esquemaNuevoReclamo.safeParse(datos);
  return resultado.success ? null : resultado.error.issues[0].message;
}

describe("esquemaNuevoReclamo", () => {
  it("acepta un reclamo sin descripción ni dirección", () => {
    expect(esquemaNuevoReclamo.parse(VALIDO)).toEqual({ ...VALIDO, descripcion: undefined, direccion: undefined });
  });

  it("quita los espacios de los costados de la descripción y la dirección", () => {
    const datos = esquemaNuevoReclamo.parse({ ...VALIDO, descripcion: "  Pozo grande  ", direccion: " San Martín 123 " });

    expect(datos.descripcion).toBe("Pozo grande");
    expect(datos.direccion).toBe("San Martín 123");
  });

  it("una descripción o una dirección en blanco cuentan como no escritas", () => {
    const datos = esquemaNuevoReclamo.parse({ ...VALIDO, descripcion: "   ", direccion: "" });

    expect(datos.descripcion).toBeUndefined();
    expect(datos.direccion).toBeUndefined();
  });

  it("no guarda datos de más que mande el navegador", () => {
    expect(esquemaNuevoReclamo.parse({ ...VALIDO, estado: "resuelto", usuarioId: "otro" })).not.toHaveProperty("estado");
  });

  it.each([
    ["sin categoría", { ...VALIDO, categoriaId: undefined }, "Elegí una categoría."],
    ["con una categoría que no es un número entero", { ...VALIDO, categoriaId: 1.5 }, "Elegí una categoría."],
    ["sin fotos", { ...VALIDO, fotos: undefined }, "Agregá al menos una foto del problema."],
    ["con una lista enorme de fotos", { ...VALIDO, fotos: Array(11).fill("x") }, "Podés subir como máximo 3 fotos."],
    ["sin ubicación", { ...VALIDO, ubicacion: undefined }, "Marcá en el mapa dónde está el problema."],
    ["con una latitud imposible", { ...VALIDO, ubicacion: { latitud: 91, longitud: 0 } }, "Marcá en el mapa dónde está el problema."],
    ["con una longitud imposible", { ...VALIDO, ubicacion: { latitud: 0, longitud: -181 } }, "Marcá en el mapa dónde está el problema."],
    [
      "fuera de la ciudad de La Rioja",
      { ...VALIDO, ubicacion: { latitud: -29.1619, longitud: -67.4975 } },
      "La ubicación tiene que estar dentro de la ciudad de La Rioja.",
    ],
    ["sin un número en la ubicación", { ...VALIDO, ubicacion: { latitud: Number.NaN, longitud: 0 } }, "Marcá en el mapa dónde está el problema."],
    [
      "con una descripción demasiado larga",
      { ...VALIDO, descripcion: "a".repeat(LARGO_MAXIMO_DESCRIPCION + 1) },
      "La descripción puede tener como máximo 1.000 caracteres.",
    ],
    [
      "con una dirección demasiado larga",
      { ...VALIDO, direccion: "a".repeat(LARGO_MAXIMO_DIRECCION + 1) },
      "La dirección puede tener como máximo 200 caracteres.",
    ],
  ])("rechaza un reclamo %s", (_, datos, esperado) => {
    expect(mensaje(datos)).toBe(esperado);
  });

  it("acepta la descripción y la dirección justo en el largo máximo", () => {
    const datos = {
      ...VALIDO,
      descripcion: "a".repeat(LARGO_MAXIMO_DESCRIPCION),
      direccion: "a".repeat(LARGO_MAXIMO_DIRECCION),
    };

    expect(mensaje(datos)).toBeNull();
  });
});
