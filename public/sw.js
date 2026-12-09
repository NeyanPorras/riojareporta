// Service worker de RiojaReporta (B13): permite que la app instalada abra aunque no haya conexión.
//
// Solo guarda la página de "sin conexión". Las demás páginas se piden siempre a la red: así nunca se
// muestran reclamos desactualizados ni datos de otra sesión. Si la red falla al abrir una página,
// se muestra la página guardada, que vuelve a intentar sola cuando vuelve la conexión.
//
// Al cambiar `sin-conexion.html`, subir VERSION: así el navegador guarda la página nueva
// y borra la anterior.
const VERSION = 1;
const PREFIJO = "riojareporta-";
const CACHE = `${PREFIJO}v${VERSION}`;
const PAGINA_SIN_CONEXION = "/sin-conexion.html";

// Al instalarse, guarda la página de "sin conexión" y se activa sin esperar a que se cierre la app.
self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(PAGINA_SIN_CONEXION, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

// Al activarse, borra lo que guardaron las versiones anteriores y toma el control de las pestañas abiertas.
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres.filter((nombre) => nombre.startsWith(PREFIJO) && nombre !== CACHE).map((nombre) => caches.delete(nombre)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Solo intercepta la apertura de páginas. Si la red responde, aunque sea con un error del servidor,
// se usa esa respuesta; si no hay red, la página de "sin conexión".
// Deja pasar todo lo de /api/, aunque sea una página: por ejemplo, la vuelta de Google al ingresar
// (/api/auth/callback/google) va directo al servidor, sin pasar por el service worker.
self.addEventListener("fetch", (evento) => {
  if (evento.request.mode !== "navigate" || new URL(evento.request.url).pathname.startsWith("/api/")) return;
  evento.respondWith(
    fetch(evento.request).catch(async () => (await caches.match(PAGINA_SIN_CONEXION)) ?? Response.error()),
  );
});
