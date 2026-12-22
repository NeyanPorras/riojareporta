import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { htmlDelCorreo, type Correo } from "./contenido";

// Se reemplaza nodemailer: el test revisa qué le pide la app, sin conectarse a ningún servidor.
const sendMail = vi.fn();
const createTransport = vi.fn<(opciones: Record<string, unknown>) => unknown>(() => ({ sendMail }));
vi.mock("nodemailer", () => ({ createTransport }));

const { enviarCorreo, enviarCorreoSinEsperar } = await import("./index");

const CORREO: Correo = {
  para: "vecina@ejemplo.com",
  asunto: "Verificá tu correo",
  parrafos: ["Confirmalo para entrar."],
  enlace: { texto: "Verificar", url: "https://app.ejemplo.com/verificar?token=abc&volver=1" },
  aclaraciones: ["Vence en 1 hora."],
};

beforeEach(() => {
  sendMail.mockReset().mockResolvedValue({});
  createTransport.mockClear();
  vi.stubEnv("SMTP_HOST", "smtp.gmail.com");
  vi.stubEnv("SMTP_PORT", "465");
  vi.stubEnv("SMTP_USER", "proyecto@ejemplo.com");
  vi.stubEnv("SMTP_PASSWORD", "clave-de-prueba");
  vi.stubEnv("SMTP_FROM", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("enviarCorreo", () => {
  it("lo envía con el servidor configurado, en texto y en HTML", async () => {
    await enviarCorreo(CORREO);

    expect(createTransport.mock.calls[0][0]).toMatchObject({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: "proyecto@ejemplo.com", pass: "clave-de-prueba" },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: { name: "RiojaReporta", address: "proyecto@ejemplo.com" },
      to: "vecina@ejemplo.com",
      subject: "Verificá tu correo",
      text: "Confirmalo para entrar.\n\nVerificar:\nhttps://app.ejemplo.com/verificar?token=abc&volver=1\n\nVence en 1 hora.\n\nRiojaReporta",
      html: expect.stringContaining('href="https://app.ejemplo.com/verificar?token=abc&amp;volver=1"'),
    });
  });

  it("sin configurar, en desarrollo muestra el correo en la terminal en lugar de enviarlo", async () => {
    vi.stubEnv("SMTP_HOST", "");
    const terminal = vi.spyOn(console, "warn").mockImplementation(() => {});

    await enviarCorreo(CORREO);

    expect(sendMail).not.toHaveBeenCalled();
    expect(terminal.mock.calls[0][0]).toContain(CORREO.enlace.url);
  });

  it("sin configurar, en producción falla y no escribe el enlace en los registros", async () => {
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("NODE_ENV", "production");
    const terminal = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(enviarCorreo(CORREO)).rejects.toThrow("falta SMTP_HOST");
    expect(terminal).not.toHaveBeenCalled();
  });
});

describe("enviarCorreoSinEsperar", () => {
  it("si el envío falla, lo registra sin la dirección ni el enlace, y no corta el pedido", async () => {
    sendMail.mockRejectedValue(Object.assign(new Error("550 vecina@ejemplo.com rechazado"), { code: "EENVELOPE", responseCode: 550 }));
    const errores = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => enviarCorreoSinEsperar(CORREO)).not.toThrow();

    await vi.waitFor(() => expect(errores).toHaveBeenCalledOnce());
    const registrado = errores.mock.calls[0].join(" ");
    expect(registrado).toContain("EENVELOPE 550");
    expect(registrado).not.toContain("vecina@ejemplo.com");
    expect(registrado).not.toContain("token=");
  });
});

describe("htmlDelCorreo", () => {
  it("no deja que un texto agregue etiquetas", () => {
    const html = htmlDelCorreo({ ...CORREO, parrafos: ['<a href="https://otro-sitio.com">Tocá</a>'] });

    expect(html).not.toContain('<a href="https://otro-sitio.com">');
    expect(html).toContain("&lt;a href=&quot;https://otro-sitio.com&quot;&gt;");
  });
});
