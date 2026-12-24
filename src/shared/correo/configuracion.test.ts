import { describe, expect, it } from "vitest";
import { leerConfiguracionDeCorreo } from "./configuracion";

const GMAIL = {
  SMTP_HOST: "smtp.gmail.com",
  SMTP_PORT: "465",
  SMTP_USER: "proyecto@ejemplo.com",
  SMTP_PASSWORD: "clave-de-prueba",
};

describe("leerConfiguracionDeCorreo", () => {
  it.each([{}, { SMTP_HOST: "" }, { SMTP_HOST: "  ", SMTP_USER: "alguien" }])("sin SMTP_HOST no está configurado: %o", (variables) => {
    expect(leerConfiguracionDeCorreo(variables)).toBeNull();
  });

  it("con los datos de Gmail usa una conexión cifrada y envía desde la misma cuenta", () => {
    expect(leerConfiguracionDeCorreo(GMAIL)).toEqual({
      servidor: "smtp.gmail.com",
      puerto: 465,
      cifradoDesdeElInicio: true,
      exigirCifrado: false,
      credenciales: { usuario: "proyecto@ejemplo.com", contrasena: "clave-de-prueba" },
      remitente: "proyecto@ejemplo.com",
    });
  });

  it("sin SMTP_PORT usa el 465", () => {
    expect(leerConfiguracionDeCorreo({ ...GMAIL, SMTP_PORT: undefined })).toMatchObject({ puerto: 465 });
  });

  it("con otro puerto exige cifrar la conexión, para no mandar la contraseña a la vista", () => {
    expect(leerConfiguracionDeCorreo({ ...GMAIL, SMTP_PORT: "587" })).toMatchObject({
      cifradoDesdeElInicio: false,
      exigirCifrado: true,
    });
  });

  it("un servidor de prueba en la misma computadora no necesita cifrado ni usuario", () => {
    expect(
      leerConfiguracionDeCorreo({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "9025", SMTP_FROM: "app@ejemplo.com" }),
    ).toMatchObject({ exigirCifrado: false, credenciales: undefined, remitente: "app@ejemplo.com" });
  });

  it.each([
    ["un puerto que no es un número", { SMTP_PORT: "gmail" }, "SMTP_PORT"],
    ["el usuario sin la contraseña", { SMTP_PASSWORD: "" }, "SMTP_PASSWORD"],
    ["la contraseña sin el usuario", { SMTP_USER: "" }, "SMTP_USER"],
    ["nadie que lo envíe", { SMTP_USER: "", SMTP_PASSWORD: "" }, "SMTP_FROM"],
  ])("rechaza %s, sin mostrar la contraseña", (_caso, cambios, variable) => {
    const leer = () => leerConfiguracionDeCorreo({ ...GMAIL, ...cambios });
    expect(leer).toThrow(variable);
    expect(leer).not.toThrow("clave-de-prueba");
  });
});
