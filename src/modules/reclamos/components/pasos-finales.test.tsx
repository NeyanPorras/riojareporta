// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ResultadoCrearReclamo } from "../actions";
import type { BorradorReclamo } from "../borrador";
import { LARGO_MAXIMO_DESCRIPCION, LARGO_MAXIMO_DIRECCION, type DatosNuevoReclamo } from "../schema";
import { PasoConfirmar, PasoDescripcion } from "./pasos-finales";

// Pantalla 4, pasos 4 y 5 (R8). El envío se reemplaza por una función falsa: el de verdad es la
// acción `crearReclamo`, que ya tiene su test de integración (R4). Acá se prueba qué hace la pantalla
// con lo que responde.

afterEach(cleanup);

const UBICACION = { latitud: -29.4125, longitud: -66.8562 };
const BORRADOR: BorradorReclamo = {
  categoriaId: 3,
  fotos: [
    { enlace: "https://fotos/a.jpg", vistaPrevia: "blob:a", type: "image/jpeg", size: 1000 },
    { enlace: "https://fotos/b.jpg", vistaPrevia: "blob:b", type: "image/jpeg", size: 1000 },
  ],
  ubicacion: UBICACION,
  descripcion: "Pozo grande en la esquina",
  direccion: "Av. Ortiz de Ocampo y Bolívar",
};

describe("PasoDescripcion", () => {
  it("avisa cada cambio de la descripción y de la dirección, y deja seguir", () => {
    const alCambiar = vi.fn();
    const alSeguir = vi.fn();
    render(<PasoDescripcion borrador={{}} alCambiar={alCambiar} alSeguir={alSeguir} />);

    fireEvent.change(screen.getByLabelText("Descripción (opcional)"), { target: { value: "Pozo" } });
    fireEvent.change(screen.getByLabelText("Dirección o referencia (opcional)"), { target: { value: "San Martín 100" } });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(alCambiar).toHaveBeenNthCalledWith(1, { descripcion: "Pozo" });
    expect(alCambiar).toHaveBeenNthCalledWith(2, { direccion: "San Martín 100" });
    expect(alSeguir).toHaveBeenCalledOnce();
  });

  it("muestra lo que el vecino ya había escrito, y no deja pasarse del largo que acepta el servidor", () => {
    render(<PasoDescripcion borrador={BORRADOR} alCambiar={() => {}} alSeguir={() => {}} />);

    const descripcion = screen.getByLabelText("Descripción (opcional)");
    const direccion = screen.getByLabelText("Dirección o referencia (opcional)");
    expect(descripcion).toHaveProperty("value", "Pozo grande en la esquina");
    expect(direccion).toHaveProperty("value", "Av. Ortiz de Ocampo y Bolívar");
    expect(descripcion).toHaveProperty("maxLength", LARGO_MAXIMO_DESCRIPCION);
    expect(direccion).toHaveProperty("maxLength", LARGO_MAXIMO_DIRECCION);
  });
});

describe("PasoConfirmar", () => {
  function mostrar(borrador: BorradorReclamo, enviar: (datos: DatosNuevoReclamo) => Promise<ResultadoCrearReclamo>) {
    const alCrear = vi.fn();
    render(<PasoConfirmar borrador={borrador} categoria="Bache" enviar={enviar} alCrear={alCrear} />);
    return { alCrear, boton: () => screen.getByRole("button", { name: /Enviar reclamo|Enviando/ }) };
  }

  it("muestra el resumen del reclamo: categoría, fotos, dirección y descripción", () => {
    mostrar(BORRADOR, vi.fn());

    expect(screen.getByRole("heading", { name: "Revisá tu reclamo" })).toBeTruthy();
    expect(screen.getByText("Bache")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Foto 1" })).toHaveProperty("src", "blob:a");
    expect(screen.getByRole("img", { name: "Foto 2" })).toHaveProperty("src", "blob:b");
    expect(screen.getByText("Av. Ortiz de Ocampo y Bolívar")).toBeTruthy();
    expect(screen.getByText("Pozo grande en la esquina")).toBeTruthy();
  });

  it("sin dirección ni descripción, lo dice", () => {
    mostrar({ ...BORRADOR, descripcion: undefined, direccion: "  " }, vi.fn());

    expect(screen.getByText("Sin dirección: queda el lugar que marcaste en el mapa.")).toBeTruthy();
    expect(screen.getByText("Sin descripción.")).toBeTruthy();
  });

  it("al enviar, manda los datos del borrador y abre el reclamo creado", async () => {
    const enviar = vi.fn().mockResolvedValue({ ok: true, id: 42 });
    const { alCrear, boton } = mostrar(BORRADOR, enviar);

    await act(async () => fireEvent.click(boton()));

    expect(enviar).toHaveBeenCalledExactlyOnceWith({
      categoriaId: 3,
      fotos: ["https://fotos/a.jpg", "https://fotos/b.jpg"],
      ubicacion: UBICACION,
      descripcion: "Pozo grande en la esquina",
      direccion: "Av. Ortiz de Ocampo y Bolívar",
    });
    expect(alCrear).toHaveBeenCalledExactlyOnceWith(42);
  });

  it("mientras se envía, el botón dice Enviando… y no deja enviar de nuevo", async () => {
    let responder: (resultado: ResultadoCrearReclamo) => void = () => {};
    const enviar = vi.fn(() => new Promise<ResultadoCrearReclamo>((resolver) => (responder = resolver)));
    const { boton } = mostrar(BORRADOR, enviar);

    fireEvent.click(boton());
    expect(boton()).toHaveProperty("textContent", "Enviando…");
    expect(boton()).toHaveProperty("disabled", true);
    fireEvent.click(boton());
    expect(enviar).toHaveBeenCalledOnce();

    await act(async () => responder({ ok: true, id: 1 }));
  });

  it("si el servidor rechaza el reclamo, muestra su mensaje y deja intentar de nuevo", async () => {
    const enviar = vi.fn().mockResolvedValue({ ok: false, mensaje: "La foto 1 no terminó de subirse. Volvé a subirla." });
    const { alCrear, boton } = mostrar(BORRADOR, enviar);

    await act(async () => fireEvent.click(boton()));

    expect(screen.getByRole("alert").textContent).toBe("La foto 1 no terminó de subirse. Volvé a subirla.");
    expect(boton()).toHaveProperty("disabled", false);
    expect(alCrear).not.toHaveBeenCalled();
  });

  it("si no hay conexión con el servidor, avisa que no se pudo enviar", async () => {
    const enviar = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const { alCrear, boton } = mostrar(BORRADOR, enviar);

    await act(async () => fireEvent.click(boton()));

    expect(screen.getByRole("alert").textContent).toBe("No se pudo enviar el reclamo. Probá de nuevo en unos minutos.");
    expect(boton()).toHaveProperty("disabled", false);
    expect(alCrear).not.toHaveBeenCalled();
  });

  it("si falta la categoría o la ubicación, no envía y pide volver a los pasos anteriores", async () => {
    const enviar = vi.fn();
    const { boton } = mostrar({ ...BORRADOR, ubicacion: undefined }, enviar);

    await act(async () => fireEvent.click(boton()));

    expect(screen.getByRole("alert").textContent).toBe("Faltan datos del reclamo. Volvé a los pasos anteriores.");
    expect(enviar).not.toHaveBeenCalled();
  });
});
