import { describe, expect, it } from "vitest";
import { mensajeDeErrorDeIngreso } from "./rules";

describe("mensajeDeErrorDeIngreso", () => {
  it("sin error no muestra nada", () => {
    expect(mensajeDeErrorDeIngreso(undefined)).toBeNull();
    expect(mensajeDeErrorDeIngreso("")).toBeNull();
  });

  it("explica qué hacer si el correo ya está registrado con contraseña", () => {
    expect(mensajeDeErrorDeIngreso("account_not_linked")).toBe(
      "Ese correo ya tiene una cuenta con contraseña. Entrá con tu correo electrónico.",
    );
  });

  it("si la persona canceló en Google, la invita a intentar de nuevo", () => {
    expect(mensajeDeErrorDeIngreso("access_denied")).toBe("Cancelaste el ingreso con Google. Podés intentar de nuevo.");
  });

  it.each(["state_mismatch", "invalid_code", "otro_error_cualquiera"])(
    "con el error %s muestra un mensaje general",
    (codigo) => {
      expect(mensajeDeErrorDeIngreso(codigo)).toBe("No se pudo entrar con Google. Probá de nuevo.");
    },
  );

  it("si llegan varios valores en la dirección, usa el primero", () => {
    expect(mensajeDeErrorDeIngreso(["access_denied", "account_not_linked"])).toBe(
      "Cancelaste el ingreso con Google. Podés intentar de nuevo.",
    );
  });
});
