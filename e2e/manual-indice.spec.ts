import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// El índice del manual de usuario (`docs/manual/README.md`) enlaza cada sección. Cuando se suma una
// sección en otro pull request, es fácil olvidar su fila: este test lo avisa.

test("cada sección del manual está en su índice", () => {
  const indice = readFileSync("docs/manual/README.md", "utf8");
  const secciones = readdirSync("docs/manual").filter((archivo) => archivo.endsWith(".md") && archivo !== "README.md");

  expect(secciones.length).toBeGreaterThan(0);
  const sinEnlace = secciones.filter((seccion) => !indice.includes(`](${seccion})`));
  expect(sinEnlace, "secciones que faltan en docs/manual/README.md").toEqual([]);
});
