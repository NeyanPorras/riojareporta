// Configuración del mapa. Es el único lugar con la URL del proveedor:
// si OpenFreeMap deja de funcionar, se cambia ESTILO_MAPA y nada más (ver docs/arquitectura.md#mapas).

// Estilo de mapa vectorial de OpenFreeMap: no requiere registro ni clave.
export const ESTILO_MAPA = "https://tiles.openfreemap.org/styles/liberty";

// Plaza 25 de Mayo, centro de la ciudad de La Rioja. MapLibre pide [longitud, latitud].
export const CENTRO_LA_RIOJA: [longitud: number, latitud: number] = [-66.8558, -29.4131];

// Muestra el casco urbano completo; el usuario puede acercarse o alejarse.
export const ZOOM_INICIAL = 13;
