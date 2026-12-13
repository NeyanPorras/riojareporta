// Almacenamiento de fotos de prueba para los tests de punta a punta. Lo levanta Playwright junto con
// la app (`webServer` en playwright.config.ts), que le pasa su dirección en las variables STORAGE_*.
//
//   node --import tsx e2e/almacenamiento-de-prueba.ts
//
// Imita solo lo que la app usa del almacenamiento S3 (src/shared/storage/almacenamiento.ts), con el
// bucket en la ruta (`/<bucket>/<ruta de la foto>`):
//   - PUT: el navegador sube la foto a la URL firmada. Se guarda en memoria, con su tipo.
//   - HEAD: `crearReclamo` lee el tipo y el tamaño de la foto, o 404 si no se subió.
//   - GET: el navegador muestra la foto con su enlace público.
//   - DELETE: la limpieza borra las fotos que no quedaron en ningún reclamo (#140).
// No revisa la firma: eso lo prueba el test de integración contra el bucket real
// (`almacenamiento.int.test.ts`). Así los tests nunca suben nada al bucket real ni necesitan sus claves.
import { createServer } from "node:http";
import { PUERTO_ALMACENAMIENTO } from "./almacenamiento-de-prueba-direccion";

type Foto = { tipo: string; datos: Buffer };
const fotos = new Map<string, Foto>();

// La app corre en otro origen (localhost:3000): el navegador pregunta antes de subir (CORS), como al
// bucket real, que también lo permite.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, PUT, DELETE",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "ETag",
};

const servidor = createServer(async (pedido, respuesta) => {
  // La clave es la ruta sin la firma: la de la subida firmada y la del enlace público coinciden.
  const ruta = new URL(pedido.url ?? "/", "http://localhost").pathname;

  if (pedido.method === "OPTIONS") {
    respuesta.writeHead(204, CORS).end();
  } else if (ruta === "/salud") {
    // Playwright espera esta respuesta para saber que el servidor ya arrancó.
    respuesta.writeHead(200, CORS).end("ok");
  } else if (pedido.method === "PUT") {
    const partes: Buffer[] = [];
    for await (const parte of pedido) partes.push(parte as Buffer);
    fotos.set(ruta, { tipo: pedido.headers["content-type"] ?? "application/octet-stream", datos: Buffer.concat(partes) });
    respuesta.writeHead(200, { ...CORS, ETag: '"e2e"' }).end();
  } else if (pedido.method === "DELETE") {
    // Como S3: borrar una foto que no está no es un error.
    fotos.delete(ruta);
    respuesta.writeHead(204, CORS).end();
  } else {
    const foto = fotos.get(ruta);
    if (!foto || (pedido.method !== "GET" && pedido.method !== "HEAD")) {
      respuesta.writeHead(foto ? 405 : 404, CORS).end();
      return;
    }
    respuesta.writeHead(200, { ...CORS, "Content-Type": foto.tipo, "Content-Length": foto.datos.length });
    respuesta.end(pedido.method === "GET" ? foto.datos : undefined);
  }
});

servidor.listen(PUERTO_ALMACENAMIENTO, "127.0.0.1", () => {
  console.log(`Almacenamiento de prueba en el puerto ${PUERTO_ALMACENAMIENTO}`);
});
