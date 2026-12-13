import { existsSync, readFileSync } from "node:fs";
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { ESTILO_MAPA } from "@/shared/ui/mapa-config";

// Lo que comparten los tests de las secciones del manual de usuario (`docs/manual/`): comprobar que
// cada texto que el manual cita entre comillas esté en la pantalla y en el test, y sacar sus capturas,
// con el mapa y los números de los reclamos listos para la imagen.
//
// Las capturas se guardan solo con `ACTUALIZAR_CAPTURAS=1`, y en un solo proyecto de Playwright, para
// que no se pisen: `celular`, salvo que la sección muestre otra pantalla (por ejemplo `escritorio`
// para el panel de la Municipalidad). Sin esa variable no se escribe nada, así que en GitHub Actions
// el test solo comprueba.

const CARPETA_DEL_MANUAL = "docs/manual";

/**
 * Las comprobaciones de una sección del manual, por ejemplo `nuevo-reclamo-y-mis-reclamos.md`.
 * `proyectoDeLasCapturas` es el proyecto de Playwright que guarda las capturas.
 */
export function seccionDelManual(archivo: string, proyectoDeLasCapturas = "celular") {
  const ruta = `${CARPETA_DEL_MANUAL}/${archivo}`;
  const manual = () => readFileSync(ruta, "utf8");

  return {
    manual,

    /** Comprueba que el manual cite `texto` entre comillas y que la pantalla lo muestre. */
    async citadoYVisible(page: Page, texto: string) {
      expect(manual(), `${ruta} cita "${texto}"`).toContain(`"${texto}"`);
      await expect(page.getByText(texto, { exact: true }).first()).toBeVisible();
    },

    /**
     * Guarda la captura `nombre`, que el manual tiene que mostrar, si se pidió con ACTUALIZAR_CAPTURAS.
     * Con `zona`, la captura es solo esa parte de la pantalla.
     */
    async capturar(page: Page, testInfo: TestInfo, nombre: string, zona?: Locator) {
      expect(manual(), `${ruta} muestra la captura ${nombre}`).toContain(`src="capturas/${nombre}.png"`);
      if (!process.env.ACTUALIZAR_CAPTURAS || testInfo.project.name !== proyectoDeLasCapturas) return;
      // Que la animación del foco o del cursor no quede a mitad de camino en la imagen.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const opciones = { path: `${CARPETA_DEL_MANUAL}/capturas/${nombre}.png`, animations: "disabled", caret: "hide" } as const;
      await (zona ? zona.screenshot(opciones) : page.screenshot(opciones));
    },

    /**
     * Comprueba que cada texto que el manual cita entre comillas esté también, entre comillas, en el
     * test de la sección (`archivoDelTest`): es decir, en una de sus comprobaciones. Así, un texto que
     * se suma al manual obliga a comprobarlo en la pantalla. No cuenta lo que está dentro de las
     * etiquetas `<img>`, ni los comentarios de una línea del test, que no comprueban nada.
     * `sinComprobarAca` son los textos que el test no cita así, cada uno con el motivo.
     */
    cadaCitadoSeComprueba(archivoDelTest: string, sinComprobarAca: Record<string, string> = {}) {
      const citados = [...manual().replace(/<img [^>]*>/g, "").matchAll(/"([^"\n]+)"/g)].map((m) => m[1]);
      const elTest = readFileSync(archivoDelTest, "utf8").replace(/^\s*\/\/.*$/gm, "");
      const sinComprobar = citados.filter((texto) => !(texto in sinComprobarAca) && !elTest.includes(`"${texto}"`));
      expect(sinComprobar, `textos que ${ruta} cita y ${archivoDelTest} no comprueba`).toEqual([]);
    },

    /** Comprueba que existan todas las capturas que muestra el manual. */
    capturasExisten() {
      const capturas = [...manual().matchAll(/src="(capturas\/[^"]+\.png)"/g)].map((m) => m[1]);
      expect(capturas.length, `${ruta} muestra al menos una captura`).toBeGreaterThan(0);
      for (const captura of capturas) {
        expect(existsSync(`${CARPETA_DEL_MANUAL}/${captura}`), `existe ${CARPETA_DEL_MANUAL}/${captura}`).toBe(true);
      }
    },
  };
}

/**
 * El mapa de fondo es de OpenFreeMap. Como en los demás tests, se reemplaza por un estilo sin calles,
 * para no depender de un servicio externo. Al sacar las capturas no se reemplaza, para que muestren
 * el mapa de verdad, con sus calles.
 */
export async function simularMapa(page: Page) {
  if (process.env.ACTUALIZAR_CAPTURAS) return;
  await page.route(ESTILO_MAPA, (ruta) =>
    ruta.fulfill({
      json: { version: 8, sources: {}, layers: [{ id: "fondo", type: "background", paint: { "background-color": "#eceee8" } }] },
    }),
  );
}

/**
 * Antes de una captura con el mapa: que carguen sus calles y que termine de moverse. Solo al sacar
 * las capturas; si no, el test no espera.
 */
export async function mapaListoParaLaCaptura(page: Page) {
  if (!process.env.ACTUALIZAR_CAPTURAS) return;
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
}

/**
 * Los números de los reclamos de prueba cambian en cada corrida. Para que las capturas no cambien cada
 * vez que se vuelven a sacar, muestran números fijos, como los ejemplos del manual (`numeros` dice
 * cuál va en lugar de cuál). Solo cambia el texto de la página, y solo cuando se sacan las capturas.
 */
export async function numerosFijos(page: Page, numeros: Record<string, number>) {
  if (!process.env.ACTUALIZAR_CAPTURAS) return;
  await page.evaluate((reemplazos) => {
    // React deja el número en un texto aparte ("Reclamo ", "4980", " · "...), así que se cambian
    // los textos que son solo un número de reclamo, y dentro de un texto, "reclamo <número>".
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      const texto = nodo.textContent!;
      if (texto.trim() in reemplazos) nodo.textContent = texto.replace(texto.trim(), String(reemplazos[texto.trim()]));
      else nodo.textContent = texto.replace(/(reclamo )(\d+)/gi, (todo, antes, id) => (id in reemplazos ? `${antes}${reemplazos[id]}` : todo));
    }
  }, numeros);
}

/**
 * Las fechas y horas de los reclamos de prueba son las de la corrida. Para que las capturas no
 * cambien cada vez que se vuelven a sacar, muestran una fecha y una hora fijas, como el ejemplo del
 * wireframe ("12/03/2026 10:41"). Solo cambia el texto de la página, y solo cuando se sacan las capturas.
 */
export async function fechasFijas(page: Page) {
  if (!process.env.ACTUALIZAR_CAPTURAS) return;
  await page.evaluate(() => {
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      nodo.textContent = nodo.textContent!.replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, "12/03/2026").replace(/\b\d{2}:\d{2}\b/g, "10:41");
    }
  });
}
