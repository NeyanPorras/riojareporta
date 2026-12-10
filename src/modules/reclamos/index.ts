// Módulo `reclamos`: alta de reclamos, "Mis reclamos" y anulación.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { pedirUrlDeSubidaDeFoto, type ResultadoUrlDeSubida } from "./actions";
export { PantallaNuevoReclamo } from "./components/pantalla-nuevo-reclamo";
export { obtenerCategoriasParaReclamar, type CategoriaParaReclamar } from "./queries";
export {
  ESTADO_ANULABLE,
  MAX_FOTOS,
  MIN_FOTOS,
  puedeAnular,
  TAMANO_MAXIMO_FOTO,
  TIPOS_FOTO_PERMITIDOS,
  validarFotos,
  type FotoAValidar,
  type ResultadoValidacionFotos,
} from "./rules";
