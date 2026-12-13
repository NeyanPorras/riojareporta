import { existsSync, readFileSync } from "node:fs";
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

// Lo que comparten los tests de las secciones del manual de usuario (`docs/manual/`): comprobar que
// cada texto que el manual cita entre comillas esté en la pantalla, y sacar sus capturas.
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
