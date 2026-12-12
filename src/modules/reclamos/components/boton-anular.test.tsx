// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ResultadoAnularReclamo } from "../actions";
import { BotonAnular } from "./boton-anular";

// Pantalla 6, el botón "Anular reclamo" (R11). La acción se reemplaza por una función falsa: la de
// verdad es `anularReclamo`, que tiene su test de integración. Acá se prueba la confirmación y qué
// hace el botón con lo que responde.

afterEach(cleanup);

const anularReclamo = () => screen.getByRole("button", { name: "Anular reclamo" });
const siAnular = () => screen.getByRole("button", { name: /Sí, anular|Anulando…/ });
const cancelar = () => screen.getByRole("button", { name: "Cancelar" });

describe("BotonAnular", () => {
  it("antes de anular pide confirmación, y Cancelar vuelve sin anular", () => {
    const anular = vi.fn();
    render(<BotonAnular id={7} anular={anular} />);

    fireEvent.click(anularReclamo());
    expect(screen.getByText("¿Anular el reclamo 7? No se puede deshacer.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Anular reclamo" })).toBeNull();

    fireEvent.click(cancelar());
    expect(anularReclamo()).toBeTruthy();
    expect(screen.queryByText("¿Anular el reclamo 7? No se puede deshacer.")).toBeNull();
    expect(anular).not.toHaveBeenCalled();
  });

  it("al confirmar, anula ese reclamo; mientras tanto dice Anulando… y no deja tocar nada", async () => {
    let responder: (resultado: ResultadoAnularReclamo) => void = () => {};
    const anular = vi.fn(() => new Promise<ResultadoAnularReclamo>((resolver) => (responder = resolver)));
    render(<BotonAnular id={7} anular={anular} />);

    fireEvent.click(anularReclamo());
    fireEvent.click(siAnular());

    expect(anular).toHaveBeenCalledExactlyOnceWith(7);
    expect(siAnular()).toHaveProperty("textContent", "Anulando…");
    expect(siAnular()).toHaveProperty("disabled", true);
    expect(cancelar()).toHaveProperty("disabled", true);
    fireEvent.click(siAnular());
    expect(anular).toHaveBeenCalledOnce();

    await act(async () => responder({ ok: true }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si la acción lo rechaza, muestra su mensaje y vuelve al botón", async () => {
    const mensaje = "Este reclamo ya no se puede anular: solo se anula mientras está en Recibido.";
    const anular = vi.fn().mockResolvedValue({ ok: false, mensaje });
    render(<BotonAnular id={7} anular={anular} />);

    fireEvent.click(anularReclamo());
    await act(async () => fireEvent.click(siAnular()));

    expect(screen.getByRole("alert").textContent).toBe(mensaje);
    expect(anularReclamo()).toHaveProperty("disabled", false);
  });

  it("si no hay conexión con el servidor, avisa que no se pudo anular", async () => {
    const anular = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    render(<BotonAnular id={7} anular={anular} />);

    fireEvent.click(anularReclamo());
    await act(async () => fireEvent.click(siAnular()));

    expect(screen.getByRole("alert").textContent).toBe("No se pudo anular el reclamo. Probá de nuevo en unos minutos.");
    expect(anularReclamo()).toHaveProperty("disabled", false);
  });
});
