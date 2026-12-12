// Módulo `mapa`: mapa público, adhesiones y aviso de reclamos cercanos.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { adherirAReclamo, type ResultadoAdhesion } from "./actions";
export { PantallaMapa } from "./components/pantalla-mapa";
export { obtenerReclamosDelMapa, type ReclamoDelMapa } from "./queries";
export { direccionDelDetalle, idDelDetalle, marcadorDeReclamo, NOMBRE_DEL_ESTADO, textoDeAdhesiones } from "./rules";
export { PantallaDetalleReclamo } from "./components/pantalla-detalle";
export { esquemaIdDeReclamo } from "./schema";
export { obtenerDetalleDelReclamo, type DetalleDelReclamo } from "./detalle";
export { obtenerReclamosCercanos, RADIO_DE_CERCANIA, type ReclamoCercano } from "./cercanos";
