// Configuración del mapa. Es el único lugar con la URL del proveedor:
// si OpenFreeMap deja de funcionar, se cambia ESTILO_MAPA y nada más (ver docs/arquitectura.md#mapas).

// Estilo de mapa vectorial de OpenFreeMap: no requiere registro ni clave.
export const ESTILO_MAPA = "https://tiles.openfreemap.org/styles/liberty";

// Plaza 25 de Mayo, centro de la ciudad de La Rioja. MapLibre pide [longitud, latitud].
export const CENTRO_LA_RIOJA: [longitud: number, latitud: number] = [-66.8558, -29.4131];

/**
 * Límites de la ciudad de La Rioja: solo se aceptan reclamos dentro de este rectángulo (#151). Es una
 * decisión del grupo y no el ejido municipal, que es todo el departamento Capital (#177, ver
 * docs/arquitectura.md#mapas). Es el rectángulo que contiene el límite administrativo de la ciudad en
 * OpenStreetMap (Nominatim, "La Rioja, Departamento Capital"), redondeado hacia afuera a la milésima
 * de grado, unos 100 m. Para ampliar la zona, se cambia acá.
 */
export const LIMITES_LA_RIOJA = { oeste: -66.933, sur: -29.481, este: -66.776, norte: -29.379 } as const;

// Muestra el casco urbano completo; el usuario puede acercarse o alejarse.
export const ZOOM_INICIAL = 13;

/** Nombre del mapa para un lector de pantalla, cuando la pantalla no le da uno más preciso. */
export const ETIQUETA_DEL_MAPA = "Mapa de la ciudad de La Rioja";

/** Lo que se muestra sobre el mapa si no se pudo cargar (#106). */
export const AVISO_SIN_MAPA = "No se pudo cargar el mapa. Revisá tu conexión y volvé a abrir la página.";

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
