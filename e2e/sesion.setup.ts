import { execFileSync } from "node:child_process";
import { test as preparar } from "@playwright/test";
import {
  ARCHIVO_SESION_ADMINISTRADOR,
  ARCHIVO_SESION_OPERADOR,
  ARCHIVO_SESION_VECINO,
  archivoSesionOperadorParaCerrar,
  archivoSesionParaCerrar,
  archivoSesionQueSubeFotos,
} from "./sesiones";

// Preparación de los tests de punta a punta: corre una vez antes que los demás (ver playwright.config.ts).
//
// `preparar-base.ts` carga las áreas y categorías iniciales y registra una vecina, un operador y
// un administrador, más una vecina y una sesión del operador por proyecto para los tests de cerrar sesión y las vecinas de los
// tests que suben fotos (`sesionParaSubirFotos`, #188). Corre en un proceso aparte, con tsx: el
// código de la app no se importa acá, porque con Node 22 falla dentro de Playwright. Este paso toma
// las cookies que imprime y guarda cada sesión en su archivo (`ARCHIVO_SESION_VECINO`,
// `ARCHIVO_SESION_OPERADOR`, `ARCHIVO_SESION_ADMINISTRADOR`, `archivoSesionParaCerrar` y
// `archivoSesionQueSubeFotos`). Los tests que necesitan una sesión la reutilizan (ver `sesiones.ts`)
// en lugar de registrar su propio usuario.

type Cookie = { name: string; value: string };

preparar("cargar los datos iniciales y guardar las sesiones de prueba", async ({ browser, baseURL }) => {
  // `node --import tsx` en lugar de `npx tsx`: así no hace falta una terminal, también en Windows.
  const salida = execFileSync(process.execPath, ["--import", "tsx", "e2e/preparar-base.ts"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  // Las cookies son la última línea: antes puede haber avisos de Better Auth.
  type Usuario =
    | "vecino"
    | "operador"
    | "administrador"
    | "cierreCelular"
    | "cierreEscritorio"
    | "cierreOperadorCelular"
    | "cierreOperadorEscritorio";
  const cookies: Record<Usuario, Cookie> & { subenFotos: Cookie[] } = JSON.parse(salida.trim().split("\n").at(-1)!);

  // Un contexto por usuario, así cada archivo guarda solo su sesión.
  const sesiones: [Cookie, string][] = [
    [cookies.vecino, ARCHIVO_SESION_VECINO],
    [cookies.operador, ARCHIVO_SESION_OPERADOR],
    [cookies.administrador, ARCHIVO_SESION_ADMINISTRADOR],
    [cookies.cierreCelular, archivoSesionParaCerrar("celular")],
    [cookies.cierreEscritorio, archivoSesionParaCerrar("escritorio")],
    [cookies.cierreOperadorCelular, archivoSesionOperadorParaCerrar("celular")],
    [cookies.cierreOperadorEscritorio, archivoSesionOperadorParaCerrar("escritorio")],
    ...cookies.subenFotos.map((cookie, n): [Cookie, string] => [cookie, archivoSesionQueSubeFotos(n)]),
  ];
  for (const [cookie, archivo] of sesiones) {
    const contexto = await browser.newContext();
    await contexto.addCookies([{ ...cookie, url: baseURL! }]);
    await contexto.storageState({ path: archivo });
    await contexto.close();
  }
});
