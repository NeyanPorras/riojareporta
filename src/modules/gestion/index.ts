// Módulo `gestion`: bandeja municipal, cambio de estado y administración.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { PantallaBandeja } from "./components/pantalla-bandeja";
export { obtenerBandejaDelArea, type ReclamoDeLaBandeja } from "./queries";
export { estadosSiguientes, puedeCambiarEstado } from "./rules";
