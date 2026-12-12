// Cálculos con puntos del mapa. MapLibre usa [longitud, latitud], en grados.
import { LIMITES_LA_RIOJA } from "./mapa-config";

export type PuntoDelMapa = [longitud: number, latitud: number];

export type Direccion = "norte" | "sur" | "este" | "oeste";

/** Metros que recorre un grado de latitud: casi lo mismo en cualquier lugar de la Tierra. */
const METROS_POR_GRADO_DE_LATITUD = 111_320;

/**
 * Corre un punto unos metros hacia una dirección. Sirve para mover el pin con las flechas del
 * teclado. Es una aproximación que alcanza para distancias cortas: un grado de longitud mide
 * menos cuanto más lejos del ecuador, así que se ajusta por la latitud.
 */
export function desplazarPunto([longitud, latitud]: PuntoDelMapa, direccion: Direccion, metros: number): PuntoDelMapa {
  const gradosDeLatitud = metros / METROS_POR_GRADO_DE_LATITUD;
  const gradosDeLongitud = metros / (METROS_POR_GRADO_DE_LATITUD * Math.cos((latitud * Math.PI) / 180));
  switch (direccion) {
    case "norte":
      return [longitud, Math.min(90, latitud + gradosDeLatitud)];
    case "sur":
      return [longitud, Math.max(-90, latitud - gradosDeLatitud)];
    case "este":
      return [longitud + gradosDeLongitud, latitud];
    case "oeste":
      return [longitud - gradosDeLongitud, latitud];
  }
}

/** Si el punto está dentro de los límites de la ciudad de La Rioja, bordes incluidos (#151). */
export function estaEnLaCiudad([longitud, latitud]: PuntoDelMapa): boolean {
  const { oeste, sur, este, norte } = LIMITES_LA_RIOJA;
  return longitud >= oeste && longitud <= este && latitud >= sur && latitud <= norte;
}

const DIRECCION_POR_TECLA = new Map<string, Direccion>([
  ["ArrowUp", "norte"],
  ["ArrowDown", "sur"],
  ["ArrowRight", "este"],
  ["ArrowLeft", "oeste"],
]);

/** La dirección que corresponde a cada flecha del teclado, o `undefined` si la tecla es otra. */
export function direccionDeLaTecla(tecla: string): Direccion | undefined {
  return DIRECCION_POR_TECLA.get(tecla);
}
