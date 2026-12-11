import { describe, expect, it } from "vitest";
import { mensajeDeConexionCortada } from "./pool";

describe("mensajeDeConexionCortada", () => {
  it("incluye el código y el motivo que da la base", () => {
    const error = Object.assign(new Error("terminating connection due to administrator command"), { code: "57P01" });

    expect(mensajeDeConexionCortada(error)).toBe(
      "Se cortó una conexión inactiva con la base de datos (57P01: terminating connection due to administrator command). La próxima consulta abre una nueva.",
    );
  });

  it("sin código, solo el motivo", () => {
    expect(mensajeDeConexionCortada(new Error("Connection terminated unexpectedly"))).toBe(
      "Se cortó una conexión inactiva con la base de datos (Connection terminated unexpectedly). La próxima consulta abre una nueva.",
    );
  });
});
