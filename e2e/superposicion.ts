import { expect, type Locator } from "@playwright/test";

// `toBeVisible()` de Playwright no mira si otro elemento queda encima. Esto sí: compara las cajas de
// los dos elementos en la pantalla.

/** Falla si las cajas de los dos elementos se tocan en la pantalla. */
export async function esperarQueNoSeSuperpongan(arriba: Locator, abajo: Locator) {
  const [a, b] = await Promise.all([arriba.boundingBox(), abajo.boundingBox()]);
  expect(a, "el primer elemento no está en la pantalla").not.toBeNull();
  expect(b, "el segundo elemento no está en la pantalla").not.toBeNull();
  const seSuperponen =
    a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
  expect(seSuperponen, `se superponen: ${JSON.stringify(a)} y ${JSON.stringify(b)}`).toBe(false);
}
