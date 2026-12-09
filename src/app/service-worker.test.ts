import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";

// Tests de la lógica de public/sw.js, sin navegador: se ejecuta el archivo con un `self`, `caches`
// y `fetch` simulados. El comportamiento en un navegador real lo prueba e2e/sin-conexion.spec.ts.

const RAIZ = join(__dirname, "../..");
const codigo = readFileSync(join(RAIZ, "public/sw.js"), "utf8");
// La versión actual del service worker y la anterior, tal como se llaman sus cachés.
const VERSION = Number(/const VERSION = (\d+);/.exec(codigo)![1]);
const CACHE_ACTUAL = `riojareporta-v${VERSION}`;
const CACHE_ANTERIOR = `riojareporta-v${VERSION - 1}`;

type Evento = { request?: Request; waitUntil: (p: Promise<unknown>) => void; respondWith: (r: Promise<Response>) => void };

function cargarServiceWorker({ red, guardados = [CACHE_ACTUAL] }: { red: () => Promise<Response>; guardados?: string[] }) {
  const oyentes: Record<string, (evento: Evento) => void> = {};
  const paginaGuardada = new Response("página sin conexión");
  const cache = { add: vi.fn(async () => {}) };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => guardados),
    delete: vi.fn(async () => true),
    match: vi.fn(async (ruta: string) => (ruta === "/sin-conexion.html" ? paginaGuardada : undefined)),
  };
  const self = {
    addEventListener: (tipo: string, oyente: (evento: Evento) => void) => (oyentes[tipo] = oyente),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  // En el navegador, `Request` acepta rutas relativas a la app; en Node no, así que se simula.
  class RequestSimulado {
    constructor(
      readonly url: string,
      readonly init: RequestInit = {},
    ) {}
    get cache() {
      return this.init.cache;
    }
  }
  new Function("self", "caches", "fetch", "Request", codigo)(self, caches, vi.fn(red), RequestSimulado);

  // Dispara un evento y devuelve lo que el service worker esperó o respondió.
  async function disparar(tipo: string, request?: Request) {
    let espera: Promise<unknown> | undefined;
    let respuesta: Promise<Response> | undefined;
    oyentes[tipo]({ request, waitUntil: (p) => (espera = p), respondWith: (r) => (respuesta = r) });
    await espera;
    return respuesta;
  }
  return { disparar, caches, cache, self, paginaGuardada };
}

const pagina = (ruta: string) => ({ url: `http://localhost:3000${ruta}`, mode: "navigate" }) as Request;
const archivo = (ruta: string) => ({ url: `http://localhost:3000${ruta}`, mode: "no-cors" }) as Request;
const sinRed = () => Promise.reject(new TypeError("Failed to fetch"));

describe("service worker (public/sw.js)", () => {
  it("al instalarse guarda la página de sin conexión pidiéndola de nuevo al servidor, y se activa enseguida", async () => {
    const sw = cargarServiceWorker({ red: sinRed });

    await sw.disparar("install");

    const [pedido] = sw.cache.add.mock.calls[0] as unknown as [Request];
    expect(pedido.url).toBe("/sin-conexion.html");
    expect(pedido.cache).toBe("reload");
    expect(sw.self.skipWaiting).toHaveBeenCalled();
  });

  it("al activarse borra solo lo guardado por versiones anteriores y toma el control", async () => {
    const sw = cargarServiceWorker({ red: sinRed, guardados: [CACHE_ANTERIOR, CACHE_ACTUAL, "otra-cosa"] });

    await sw.disparar("activate");

    expect(sw.caches.delete.mock.calls).toEqual([[CACHE_ANTERIOR]]);
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });

  it("con conexión, devuelve la página de la red, aunque sea un error del servidor", async () => {
    const deLaRed = new Response("error", { status: 500 });
    const sw = cargarServiceWorker({ red: async () => deLaRed });

    expect(await sw.disparar("fetch", pagina("/mis-reclamos"))).toBe(deLaRed);
  });

  it("sin conexión, al abrir una página devuelve la página de sin conexión", async () => {
    const sw = cargarServiceWorker({ red: sinRed });

    expect(await sw.disparar("fetch", pagina("/mis-reclamos"))).toBe(sw.paginaGuardada);
  });

  it("no intercepta lo que no es abrir una página (imágenes, datos, la API de ingreso)", async () => {
    const sw = cargarServiceWorker({ red: sinRed });

    expect(await sw.disparar("fetch", archivo("/icons/icon.svg"))).toBeUndefined();
    expect(await sw.disparar("fetch", archivo("/api/auth/get-session"))).toBeUndefined();
  });

  it("no intercepta las páginas de /api/, como la vuelta de Google al ingresar", async () => {
    const sw = cargarServiceWorker({ red: sinRed });

    expect(await sw.disparar("fetch", pagina("/api/auth/callback/google?code=codigo&state=estado"))).toBeUndefined();
    expect(await sw.disparar("fetch", pagina("/api/auth/error?error=access_denied"))).toBeUndefined();
  });

  it("sí intercepta una página cuya ruta solo empieza parecido a /api", async () => {
    const sw = cargarServiceWorker({ red: sinRed });

    expect(await sw.disparar("fetch", pagina("/apiario"))).toBe(sw.paginaGuardada);
  });
});

describe("encabezados del service worker (next.config.ts)", () => {
  it("sw.js y la página de sin conexión no quedan en la caché HTTP del navegador", async () => {
    const reglas = await nextConfig.headers!();
    const de = (ruta: string) => Object.fromEntries(reglas.find((r) => r.source === ruta)!.headers.map((h) => [h.key, h.value]));

    expect(de("/sw.js")["Cache-Control"]).toContain("no-cache");
    expect(de("/sw.js")["Content-Security-Policy"]).toBe("default-src 'self'; script-src 'self'");
    expect(de("/sin-conexion.html")["Cache-Control"]).toBe("no-cache");
  });
});
