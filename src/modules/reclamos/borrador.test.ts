import { describe, expect, it } from "vitest";
import { datosParaEnviar, type BorradorReclamo } from "./borrador";

const foto = (enlace: string) => ({ enlace, vistaPrevia: `blob:${enlace}`, type: "image/jpeg", size: 1000 });
const UBICACION = { latitud: -29.4125, longitud: -66.8562 };

describe("datosParaEnviar", () => {
  it("arma los datos de crearReclamo con los enlaces de las fotos, en el orden en que se eligieron", () => {
    const borrador: BorradorReclamo = {
      categoriaId: 3,
      fotos: [foto("https://fotos/b.jpg"), foto("https://fotos/a.jpg")],
      ubicacion: UBICACION,
      descripcion: "Pozo grande",
      direccion: "Av. Ortiz de Ocampo y Bolívar",
    };

    expect(datosParaEnviar(borrador)).toEqual({
      categoriaId: 3,
      fotos: ["https://fotos/b.jpg", "https://fotos/a.jpg"],
      ubicacion: UBICACION,
      descripcion: "Pozo grande",
      direccion: "Av. Ortiz de Ocampo y Bolívar",
    });
  });

  it("sin descripción ni dirección los manda vacíos, porque son opcionales", () => {
    const datos = datosParaEnviar({ categoriaId: 3, fotos: [foto("https://fotos/a.jpg")], ubicacion: UBICACION });

    expect(datos).toEqual({ categoriaId: 3, fotos: ["https://fotos/a.jpg"], ubicacion: UBICACION });
  });

  it("sin categoría o sin ubicación no hay nada para enviar", () => {
    expect(datosParaEnviar({ fotos: [foto("https://fotos/a.jpg")], ubicacion: UBICACION })).toBeUndefined();
    expect(datosParaEnviar({ categoriaId: 3, fotos: [foto("https://fotos/a.jpg")] })).toBeUndefined();
  });
});
