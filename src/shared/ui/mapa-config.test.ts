import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { CENTRO_LA_RIOJA, ESTILO_MAPA, LIMITES_LA_RIOJA, TEXTOS_DEL_MAPA, ZOOM_INICIAL } from "./mapa-config";

// Devuelve los archivos .ts y .tsx de una carpeta y sus subcarpetas.
function archivosDeCodigo(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosDeCodigo(ruta);
    return /\.tsx?$/.test(entrada.name) ? [ruta] : [];
  });
}

describe("configuración del mapa", () => {
  it("centra el mapa en la ciudad de La Rioja", () => {
    const [longitud, latitud] = CENTRO_LA_RIOJA;
    // Rectángulo que contiene el casco urbano de la ciudad.
    expect(longitud).toBeGreaterThan(-66.9);
    expect(longitud).toBeLessThan(-66.8);
    expect(latitud).toBeGreaterThan(-29.46);
    expect(latitud).toBeLessThan(-29.37);
  });

  it("limita los reclamos al rectángulo de la ciudad de La Rioja de OpenStreetMap (#151)", () => {
    expect(LIMITES_LA_RIOJA).toEqual({ oeste: -66.933, sur: -29.481, este: -66.776, norte: -29.379 });
  });

  it("usa un zoom que muestra la ciudad y no toda la provincia", () => {
    expect(ZOOM_INICIAL).toBeGreaterThanOrEqual(12);
    expect(ZOOM_INICIAL).toBeLessThanOrEqual(15);
  });

  it("usa el estilo de OpenFreeMap por HTTPS", () => {
    expect(ESTILO_MAPA).toMatch(/^https:\/\/tiles\.openfreemap\.org\/styles\//);
  });

  it("traduce al español los textos de MapLibre que se ven o se leen en la app (#158)", () => {
    expect(TEXTOS_DEL_MAPA).toEqual({
      "AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución",
      "AttributionControl.MapFeedback": "Opinar sobre el mapa",
      "Map.Title": "Mapa",
      "Marker.Title": "Marcador del mapa",
    });
  });

  it("define la URL del estilo en un solo archivo", () => {
    const src = join(process.cwd(), "src");
    const conLaUrl = archivosDeCodigo(src)
      .filter((archivo) => !/\.test\.tsx?$/.test(archivo))
      .filter((archivo) => readFileSync(archivo, "utf8").includes("openfreemap.org"))
      .map((archivo) => relative(src, archivo).replaceAll("\\", "/"));
    expect(conLaUrl).toEqual(["shared/ui/mapa-config.ts"]);
  });
});
