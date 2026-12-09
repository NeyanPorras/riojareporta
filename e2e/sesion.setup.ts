import { execFileSync } from "node:child_process";
import { test as preparar } from "@playwright/test";
import { ARCHIVO_SESION_VECINO } from "./sesiones";

// Preparación de los tests de punta a punta: corre una vez antes que los demás (ver playwright.config.ts).
//
// `preparar-base.ts` carga las áreas y categorías iniciales y registra una vecina. Corre en un
// proceso aparte, con tsx: el código de la app no se importa acá, porque con Node 22 falla
// dentro de Playwright. Este paso toma la cookie que imprime y guarda la sesión en
// `ARCHIVO_SESION_VECINO`. Los tests que necesitan una sesión la reutilizan (ver `sesiones.ts`)
// en lugar de registrar su propio usuario.

preparar("cargar los datos iniciales y guardar la sesión de una vecina", async ({ page, baseURL }) => {
  // `node --import tsx` en lugar de `npx tsx`: así no hace falta una terminal, también en Windows.
  const salida = execFileSync(process.execPath, ["--import", "tsx", "e2e/preparar-base.ts"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  // La cookie es la última línea: antes puede haber avisos de Better Auth.
  const cookie: { name: string; value: string } = JSON.parse(salida.trim().split("\n").at(-1)!);

  await page.context().addCookies([{ ...cookie, url: baseURL! }]);
  await page.context().storageState({ path: ARCHIVO_SESION_VECINO });
});
