// Prepara la base para los tests de punta a punta. Lo corre `sesion.setup.ts` en un proceso aparte,
// con tsx, igual que `npm run db:seed`: si el código de la app se importara dentro de Playwright,
// con Node 22 falla al cargar Better Auth y la base de datos.
//
// 1. Carga las áreas y categorías iniciales. Lo que ya existe no se toca.
// 2. Registra una vecina llamando a Better Auth desde acá, no con un pedido HTTP: el límite de
//    intentos de Better Auth solo cuenta los pedidos HTTP (ver docs/pruebas.md).
// 3. Escribe en la salida, como JSON, la cookie de la sesión. La firma Better Auth con
//    BETTER_AUTH_SECRET, la misma clave que usa la app que se prueba.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const COOKIE_DE_SESION = "better-auth.session_token";

async function main() {
  // Se importan después de leer los `.env`: necesitan DATABASE_URL y BETTER_AUTH_SECRET al cargarse.
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { auth } = await import("@/shared/auth");
  try {
    await cargarDatosIniciales(db);
    const { headers } = await auth.api.signUpEmail({
      body: {
        name: "Vecina de prueba",
        email: `e2e-vecina-${Date.now()}@ejemplo.com`,
        password: "una-clave-segura",
      },
      returnHeaders: true,
    });

    // Cada `Set-Cookie` es "nombre=valor; Path=/; ...". El valor puede tener "=", así que se corta en el primero.
    const cookie = headers
      .getSetCookie()
      .map((linea) => linea.split(";")[0])
      .find((par) => par.startsWith(`${COOKIE_DE_SESION}=`));
    if (!cookie) throw new Error(`Better Auth no devolvió la cookie ${COOKIE_DE_SESION}.`);
    const valor = cookie.slice(cookie.indexOf("=") + 1);

    console.log(JSON.stringify({ name: COOKIE_DE_SESION, value: valor }));
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
