// Módulo `gestion`: bandeja municipal, cambio de estado y administración.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { PantallaBandeja } from "./components/pantalla-bandeja";
export { CargandoGestion, PantallaGestion } from "./components/pantalla-gestion";
export { PantallaCategorias } from "./components/pantalla-categorias";
export { PantallaEditarCategoria, PantallaNuevaCategoria } from "./components/pantalla-categoria";
export { obtenerBandejaDelArea, type ReclamoDeLaBandeja } from "./queries";
export { estadosSiguientes, puedeCambiarEstado, RUTA_CATEGORIAS } from "./rules";
