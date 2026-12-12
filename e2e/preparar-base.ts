// Prepara la base para los tests de punta a punta. Lo corre `sesion.setup.ts` en un proceso aparte,
// con tsx, igual que `npm run db:seed`: si el código de la app se importara dentro de Playwright,
// con Node 22 falla al cargar Better Auth y la base de datos.
//
// 1. Borra las categorías y áreas que dejó `administracion.spec.ts` si una corrida anterior se cortó
//    antes de su `afterAll` (empiezan con "E2E "), y carga las áreas y categorías iniciales si la
//    base no tiene ninguna área, como `npm run db:seed` (#113). Si ya tiene, no toca nada.
// 2. Registra una vecina, un operador, un administrador y una vecina por proyecto para el test de
//    cerrar sesión (`e2e/perfil.spec.ts`), llamando a Better Auth desde acá, no con un pedido HTTP:
//    el límite de intentos de Better Auth solo cuenta los pedidos HTTP (ver docs/pruebas.md).
//    El operador se registra como vecino, igual que cualquiera, y después se le asigna el rol y
//    un área, como lo haría un administrador (G10). El administrador también se registra como
//    vecino y después se le cambia el rol: no tiene área. Cerrar sesión borra la sesión de la base,
//    así que ese test no puede usar la de la vecina que comparten los demás, y como `celular` y
//    `escritorio` corren a la vez, cada uno necesita la suya.
// 3. Escribe en la salida, como JSON, la cookie de la sesión de cada uno. La firma Better Auth con
//    BETTER_AUTH_SECRET, la misma clave que usa la app que se prueba.
import { loadEnvConfig } from "@next/env";
import { PREFIJO_DE_ADMINISTRACION_DE_PRUEBA } from "./administracion-de-prueba-prefijo";

loadEnvConfig(process.cwd());

const COOKIE_DE_SESION = "better-auth.session_token";

async function main() {
  // Se importan después de leer los `.env`: necesitan DATABASE_URL y BETTER_AUTH_SECRET al cargarse.
  const { eq } = await import("drizzle-orm");
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { area, usuario } = await import("@/shared/db/schema");
  const { auth } = await import("@/shared/auth");

  // Registra a alguien y devuelve su id y el valor de la cookie de su sesión.
  async function registrar(nombre: string, prefijo: string) {
    const { headers, response } = await auth.api.signUpEmail({
      body: { name: nombre, email: `e2e-${prefijo}-${Date.now()}@ejemplo.com`, password: "una-clave-segura" },
      returnHeaders: true,
    });
    // Cada `Set-Cookie` es "nombre=valor; Path=/; ...". El valor puede tener "=", así que se corta en el primero.
    const cookie = headers
      .getSetCookie()
      .map((linea) => linea.split(";")[0])
      .find((par) => par.startsWith(`${COOKIE_DE_SESION}=`));
    if (!cookie) throw new Error(`Better Auth no devolvió la cookie ${COOKIE_DE_SESION}.`);
    return { id: response.user.id, valor: cookie.slice(cookie.indexOf("=") + 1) };
  }

  try {
    // Si quedara una, `nuevo-reclamo.spec.ts` fallaría: espera que el paso 1 muestre solo las iniciales.
    const { borrarAdministracionDePrueba } = await import("./administracion-de-prueba-borrar");
    await borrarAdministracionDePrueba(db, PREFIJO_DE_ADMINISTRACION_DE_PRUEBA);
    await cargarDatosIniciales(db);
    const vecina = await registrar("Vecina de prueba", "vecina");
    const operador = await registrar("Operador de prueba", "operador");
    const [{ id: areaId }] = await db.select({ id: area.id }).from(area).orderBy(area.id).limit(1);
    await db.update(usuario).set({ rol: "operador", areaId }).where(eq(usuario.id, operador.id));
    const administrador = await registrar("Administradora de prueba", "administrador");
    await db.update(usuario).set({ rol: "administrador" }).where(eq(usuario.id, administrador.id));
    const cierreCelular = await registrar("Vecina que cierra sesión", "cierre-celular");
    const cierreEscritorio = await registrar("Vecina que cierra sesión", "cierre-escritorio");

    console.log(
      JSON.stringify({
        vecino: { name: COOKIE_DE_SESION, value: vecina.valor },
        operador: { name: COOKIE_DE_SESION, value: operador.valor },
        administrador: { name: COOKIE_DE_SESION, value: administrador.valor },
        cierreCelular: { name: COOKIE_DE_SESION, value: cierreCelular.valor },
        cierreEscritorio: { name: COOKIE_DE_SESION, value: cierreEscritorio.valor },
      }),
    );
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
