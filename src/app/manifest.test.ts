import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

// Lee el ancho y el alto de un PNG desde su encabezado.
function medidasPng(ruta: string) {
  const archivo = readFileSync(join(process.cwd(), "public", ruta));
  return `${archivo.readUInt32BE(16)}x${archivo.readUInt32BE(20)}`;
}

describe("manifiesto web", () => {
  const datos = manifest();
  const iconos = datos.icons ?? [];

  it("tiene lo que piden los navegadores para ofrecer instalar la app", () => {
    expect(datos.name).toBe("RiojaReporta");
    expect(datos.short_name).toBeTruthy();
    expect(datos.start_url).toBe("/");
    expect(["standalone", "fullscreen", "minimal-ui"]).toContain(datos.display);
  });

  it("incluye íconos comunes de 192 y 512 px", () => {
    const comunes = iconos.filter((icono) => icono.purpose === "any").map((icono) => icono.sizes);
    expect(comunes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });

  it("cada ícono existe en public/ y mide lo que declara", () => {
    for (const icono of iconos) {
      expect(medidasPng(icono.src), icono.src).toBe(icono.sizes);
    }
  });
});
