import { describe, expect, it } from "vitest";
import { ROLES } from "@/shared/db/schema";
import { destinoSegunRol, inicialDelUsuario, mensajeDeErrorDeIngreso, RUTA_BANDEJA, RUTA_MAPA } from "./rules";

describe("destinoSegunRol", () => {
  it("un vecino va al mapa", () => {
    expect(destinoSegunRol("vecino")).toBe("/");
    expect(RUTA_MAPA).toBe("/");
  });

  it("un operador va a la bandeja", () => {
    expect(destinoSegunRol("operador")).toBe("/bandeja");
    expect(RUTA_BANDEJA).toBe("/bandeja");
  });

  it("un administrador también va a la bandeja", () => {
    expect(destinoSegunRol("administrador")).toBe("/bandeja");
  });

  it("todos los roles tienen una pantalla de destino", () => {
    for (const rol of ROLES) expect([RUTA_MAPA, RUTA_BANDEJA]).toContain(destinoSegunRol(rol));
  });

  it.each([undefined, null, "", "superusuario", "toString"])(
    "con el rol %j, que no es uno conocido, va al mapa, la pantalla con menos permisos",
    (rol) => {
      expect(destinoSegunRol(rol)).toBe("/");
    },
  );
});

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

describe("inicialDelUsuario", () => {
  it("usa la primera letra del nombre, en mayúscula", () => {
    expect(inicialDelUsuario("vecina de prueba", "vecina@ejemplo.com")).toBe("V");
    expect(inicialDelUsuario("  ñandú", null)).toBe("Ñ");
    expect(inicialDelUsuario("Ángela", null)).toBe("Á");
  });

  it("si el nombre está vacío, usa la del correo", () => {
    expect(inicialDelUsuario("   ", "operador@ejemplo.com")).toBe("O");
    expect(inicialDelUsuario(null, "operador@ejemplo.com")).toBe("O");
  });

  it("si no hay nombre ni correo, muestra un signo de pregunta", () => {
    expect(inicialDelUsuario("", "")).toBe("?");
    expect(inicialDelUsuario(undefined, undefined)).toBe("?");
  });

  it("no corta una letra que ocupa dos posiciones", () => {
    expect(inicialDelUsuario("😀 Vecina", null)).toBe("😀");
  });
});
