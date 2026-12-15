import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR_DE_FONDO, COLOR_PRINCIPAL } from "./colores-de-la-app";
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

  it("usa los colores de la app, los mismos de globals.css (#231)", () => {
    expect(datos.theme_color).toBe(COLOR_PRINCIPAL);
    expect(datos.background_color).toBe(COLOR_DE_FONDO);
    const estilos = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(estilos).toContain(`--primary: ${COLOR_PRINCIPAL};`);
    expect(estilos).toContain(`--background: ${COLOR_DE_FONDO};`);
    // La página sin conexión no puede importar el color: lo tiene escrito.
    const sinConexion = readFileSync(join(process.cwd(), "public/sin-conexion.html"), "utf8");
    expect(sinConexion).toContain(`<meta name="theme-color" content="${COLOR_PRINCIPAL}" />`);
  });
});
