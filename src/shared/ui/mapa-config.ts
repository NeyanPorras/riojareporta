// Configuración del mapa. Es el único lugar con la URL del proveedor:
// si OpenFreeMap deja de funcionar, se cambia ESTILO_MAPA y nada más (ver docs/arquitectura.md#mapas).

// Estilo de mapa vectorial de OpenFreeMap: no requiere registro ni clave.
export const ESTILO_MAPA = "https://tiles.openfreemap.org/styles/liberty";

// Plaza 25 de Mayo, centro de la ciudad de La Rioja. MapLibre pide [longitud, latitud].
export const CENTRO_LA_RIOJA: [longitud: number, latitud: number] = [-66.8558, -29.4131];

// Muestra el casco urbano completo; el usuario puede acercarse o alejarse.
export const ZOOM_INICIAL = 13;

// Textos que MapLibre pone en el mapa, en español (#158). Los lee un lector de pantalla y aparecen
// al pasar el mouse. Con esta configuración, MapLibre muestra el botón de la atribución y el nombre
// del mapa; los otros dos se traducen por si se usan más adelante. Las claves son las de
// `node_modules/maplibre-gl/src/ui/default_locale.ts`: las que no están acá quedan en inglés. Si
// MapLibre cambia el nombre de una, TypeScript lo marca, en lugar de que deje de traducirse sin avisar.
export const TEXTOS_DEL_MAPA = {
  "AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución",
  "AttributionControl.MapFeedback": "Opinar sobre el mapa",
  "Map.Title": "Mapa",
  "Marker.Title": "Marcador del mapa",
} as const satisfies Partial<Record<ClaveDeTextoDelMapa, string>>;

type ClaveDeTextoDelMapa = Parameters<import("maplibre-gl").Map["_getUIString"]>[0];
