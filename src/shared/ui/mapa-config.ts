// Configuración del mapa. Es el único lugar con la URL del proveedor:
// si OpenFreeMap deja de funcionar, se cambia ESTILO_MAPA y nada más (ver docs/arquitectura.md#mapas).

// Estilo de mapa vectorial de OpenFreeMap: no requiere registro ni clave.
export const ESTILO_MAPA = "https://tiles.openfreemap.org/styles/liberty";

// Plaza 25 de Mayo, centro de la ciudad de La Rioja. MapLibre pide [longitud, latitud].
export const CENTRO_LA_RIOJA: [longitud: number, latitud: number] = [-66.8558, -29.4131];

// Muestra el casco urbano completo; el usuario puede acercarse o alejarse.
export const ZOOM_INICIAL = 13;

/** Nombre del mapa para un lector de pantalla, cuando la pantalla no le da uno más preciso. */
export const ETIQUETA_DEL_MAPA = "Mapa de la ciudad de La Rioja";

/** Lo que se muestra sobre el mapa si no se pudo cargar (#106). */
export const AVISO_SIN_MAPA = "No se pudo cargar el mapa. Revisá tu conexión y volvé a abrir la página.";
