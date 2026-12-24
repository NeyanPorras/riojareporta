// Servidor de correo de prueba para los tests de punta a punta (#115). Lo levanta Playwright junto con
// la app (`webServer` en playwright.config.ts), que le pasa su dirección en las variables SMTP_*.
//
//   node --import tsx e2e/correo-de-prueba.ts
//
// Recibe los correos por SMTP, como Gmail, y guarda sus enlaces en memoria: nunca envía nada. Los tests
// los piden con `enlaceDelCorreo` (correo-de-prueba-direccion.ts).
import { createServer } from "node:http";
import { SMTPServer } from "smtp-server";
import { PUERTO_BANDEJA_DE_CORREO, PUERTO_SMTP } from "./correo-de-prueba-direccion";

const enlaces: { para: string; enlace: string }[] = [];

/** Une las líneas que corta el formato del correo y traduce los caracteres escritos como `=3D`. */
function decodificar(mensaje: string): string {
  return mensaje
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-F]{2})/g, (_, codigo: string) => String.fromCharCode(parseInt(codigo, 16)));
}

const smtp = new SMTPServer({
  // La app se conecta desde la misma computadora: sin usuario ni cifrado.
  authOptional: true,
  disabledCommands: ["AUTH", "STARTTLS"],
  onData(datos, sesion, terminar) {
    const partes: Buffer[] = [];
    datos.on("data", (parte: Buffer) => partes.push(parte));
    datos.on("end", () => {
      // El primer enlace es el de la versión en texto, que va antes que la de HTML.
      const enlace = decodificar(Buffer.concat(partes).toString("latin1")).match(/https?:\/\/[^\s"<]+/)?.[0];
      if (enlace) for (const { address } of sesion.envelope.rcptTo) enlaces.push({ para: address, enlace });
      terminar();
    });
  },
});
smtp.on("error", (error) => console.error("Correo de prueba:", error.message));

const bandeja = createServer((pedido, respuesta) => {
  const { pathname, searchParams } = new URL(pedido.url ?? "/", "http://localhost");
  if (pathname === "/salud") {
    // Playwright espera esta respuesta para saber que el servidor ya arrancó.
    respuesta.writeHead(200).end("ok");
    return;
  }
  const parte = searchParams.get("parte") ?? "";
  const encontrado = enlaces.findLast(({ para, enlace }) => para === searchParams.get("para") && enlace.includes(parte));
  respuesta.writeHead(pathname === "/enlace" && encontrado ? 200 : 404).end(encontrado?.enlace);
});

smtp.listen(PUERTO_SMTP, "127.0.0.1", () => {
  bandeja.listen(PUERTO_BANDEJA_DE_CORREO, "127.0.0.1", () => {
    console.log(`Correo de prueba: SMTP en el puerto ${PUERTO_SMTP}, enlaces en el ${PUERTO_BANDEJA_DE_CORREO}`);
  });
});
