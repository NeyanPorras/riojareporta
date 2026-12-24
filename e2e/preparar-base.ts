// Prepara la base para los tests de punta a punta. Lo corre `sesion.setup.ts` en un proceso aparte,
// con tsx, igual que `npm run db:seed`: si el código de la app se importara dentro de Playwright,
// con Node 22 falla al cargar Better Auth y la base de datos.
//
// 1. Borra las categorías y áreas que dejó `administracion.spec.ts` si una corrida anterior se cortó
//    antes de su `afterAll` (empiezan con "E2E "), y los reclamos de prueba que quedaron de la misma
//    forma (`reclamos-de-prueba-que-quedaron.ts`, #210). Después carga las áreas y categorías
//    iniciales si la base no tiene ninguna área, como `npm run db:seed` (#113). Si ya tiene, no toca
//    nada.
// 2. Registra una vecina, un operador, un administrador y una vecina por proyecto para el test de
//    cerrar sesión (`e2e/perfil.spec.ts`), llamando a Better Auth desde acá, no con un pedido HTTP:
//    el límite de intentos de Better Auth solo cuenta los pedidos HTTP (ver docs/pruebas.md).
//    El operador se registra como vecino, igual que cualquiera, y después se le asigna el rol y
//    un área, como lo haría un administrador (G10). El administrador también se registra como
//    vecino y después se le cambia el rol: no tiene área. Cerrar sesión borra la sesión de la base,
//    así que ese test no puede usar la de la vecina que comparten los demás, y como `celular` y
//    `escritorio` corren a la vez, cada uno necesita la suya. Por lo mismo abre otras dos sesiones del
//    operador, una por proyecto, para el test que cierra la sesión desde la bandeja (#227). Además registra las vecinas que usan
//    los tests que suben fotos (`VECINAS_QUE_SUBEN_FOTOS`), así ninguna llega al límite de fotos
//    por día de la app (#188). Antes, los operadores de prueba de corridas anteriores vuelven a ser
//    vecinos (#206): en la base de la computadora se acumulaban, uno por corrida, y la tabla de
//    Operadores (G10) se hacía tan pesada que, con muchos tests a la vez, tardaba más de lo que
//    esperan los tests en mostrarse.
// 3. Escribe en la salida, como JSON, la cookie de la sesión de cada uno. La firma Better Auth con
//    BETTER_AUTH_SECRET, la misma clave que usa la app que se prueba.
import { loadEnvConfig } from "@next/env";
import { PREFIJO_DE_ADMINISTRACION_DE_PRUEBA } from "./administracion-de-prueba-prefijo";
import { COOKIE_DE_SESION, otraSesion, patronDeCorreo, registrarConSesion } from "./registrar-de-prueba";
import { CORREO_SIN_VERIFICAR, VECINAS_QUE_SUBEN_FOTOS } from "./sesiones";

loadEnvConfig(process.cwd());

const NOMBRE_DEL_OPERADOR = "Operador de prueba";
const PREFIJO_DEL_OPERADOR = "operador";

async function main() {
  // Se importan después de leer los `.env`: necesitan DATABASE_URL y BETTER_AUTH_SECRET al cargarse.
  const { and, eq, like } = await import("drizzle-orm");
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { area, usuario } = await import("@/shared/db/schema");
  const { auth } = await import("@/shared/auth");

  const registrar = (nombre: string, prefijo: string) => registrarConSesion(auth, nombre, prefijo);

  try {
    // Si quedara una, `nuevo-reclamo.spec.ts` fallaría: espera que el paso 1 muestre solo las iniciales.
    const { borrarAdministracionDePrueba } = await import("./administracion-de-prueba-borrar");
    await borrarAdministracionDePrueba(db, PREFIJO_DE_ADMINISTRACION_DE_PRUEBA);
    // Los reclamos de prueba de corridas que se cortaron: si no, la bandeja se llena (#210).
    const { borrarReclamosDePruebaQueQuedaron } = await import("./reclamos-de-prueba-que-quedaron");
    const reclamosQueQuedaron = await borrarReclamosDePruebaQueQuedaron(db);
    // A la salida de error, que se ve en la terminal: la salida normal es solo el JSON de las cookies.
    if (reclamosQueQuedaron > 0) {
      console.warn(`Se borraron ${reclamosQueQuedaron} reclamos de prueba de corridas anteriores que se cortaron.`);
    }
    await cargarDatosIniciales(db);
    const vecina = await registrar("Vecina de prueba", "vecina");
    // Solo los que registró este script: se llaman así y tienen su correo de prueba (`patronDeCorreo`).
    await db
      .update(usuario)
      .set({ rol: "vecino", areaId: null })
      .where(
        and(
          eq(usuario.rol, "operador"),
          eq(usuario.nombre, NOMBRE_DEL_OPERADOR),
          like(usuario.email, patronDeCorreo(PREFIJO_DEL_OPERADOR)),
        ),
      );
    const operador = await registrar(NOMBRE_DEL_OPERADOR, PREFIJO_DEL_OPERADOR);
    const [{ id: areaId }] = await db.select({ id: area.id }).from(area).orderBy(area.id).limit(1);
    await db.update(usuario).set({ rol: "operador", areaId }).where(eq(usuario.id, operador.id));
    const cierreOperadorCelular = await otraSesion(auth, operador.email);
    const cierreOperadorEscritorio = await otraSesion(auth, operador.email);
    const administrador = await registrar("Administradora de prueba", "administrador");
    await db.update(usuario).set({ rol: "administrador" }).where(eq(usuario.id, administrador.id));
    // Siempre la misma: los tests solo comprueban que no se la puede hacer operadora (#115).
    await db
      .insert(usuario)
      .values({ id: "e2e-sin-verificar", nombre: "Vecina sin verificar", email: CORREO_SIN_VERIFICAR })
      .onConflictDoNothing();
    const cierreCelular = await registrar("Vecina que cierra sesión", "cierre-celular");
    const cierreEscritorio = await registrar("Vecina que cierra sesión", "cierre-escritorio");
    const subenFotos = await Promise.all(
      Array.from({ length: VECINAS_QUE_SUBEN_FOTOS }, (_, n) => registrar("Vecina de prueba", `fotos-${n}`)),
    );

    console.log(
      JSON.stringify({
        vecino: { name: COOKIE_DE_SESION, value: vecina.valor },
        operador: { name: COOKIE_DE_SESION, value: operador.valor },
        administrador: { name: COOKIE_DE_SESION, value: administrador.valor },
        cierreCelular: { name: COOKIE_DE_SESION, value: cierreCelular.valor },
        cierreEscritorio: { name: COOKIE_DE_SESION, value: cierreEscritorio.valor },
        cierreOperadorCelular: { name: COOKIE_DE_SESION, value: cierreOperadorCelular },
        cierreOperadorEscritorio: { name: COOKIE_DE_SESION, value: cierreOperadorEscritorio },
        subenFotos: subenFotos.map((vecina) => ({ name: COOKIE_DE_SESION, value: vecina.valor })),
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
