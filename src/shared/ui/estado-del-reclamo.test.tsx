// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ESTADOS_RECLAMO } from "@/shared/db/schema";
import { COLOR_DEL_ESTADO, EtiquetaDeEstado, ICONO_DEL_ESTADO } from "./estado-del-reclamo";

afterEach(cleanup);

describe("EtiquetaDeEstado", () => {
  it("dice el nombre del estado, así el color no es la única señal", () => {
    render(<EtiquetaDeEstado estado="en_proceso" />);
    expect(screen.getByText("En proceso")).toBeTruthy();
  });

  it("cada estado tiene su color y su ícono", () => {
    for (const estado of ESTADOS_RECLAMO) {
      expect(COLOR_DEL_ESTADO[estado], estado).toMatch(/^var\(--estado-/);
      expect(ICONO_DEL_ESTADO[estado], estado).toBeDefined();
    }
    expect(new Set(Object.values(COLOR_DEL_ESTADO)).size).toBe(ESTADOS_RECLAMO.length);
  });
});
