// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FotosDelReclamo } from "./fotos-del-reclamo";

afterEach(cleanup);

describe("FotosDelReclamo", () => {
  it("muestra las fotos en el orden recibido, con su número en el texto alternativo", () => {
    render(<FotosDelReclamo fotos={["https://fotos/primera.jpg", "https://fotos/segunda.jpg"]} />);

    const fotos = within(screen.getByRole("list", { name: "Fotos del reclamo" })).getAllByRole("img");
    expect(fotos.map((foto) => [foto.getAttribute("src"), foto.getAttribute("alt")])).toEqual([
      ["https://fotos/primera.jpg", "Foto 1 de 2"],
      ["https://fotos/segunda.jpg", "Foto 2 de 2"],
    ]);
  });

  it("sin fotos, avisa en lugar de mostrar una lista vacía", () => {
    render(<FotosDelReclamo fotos={[]} />);

    expect(screen.getByText("Este reclamo no tiene fotos.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
