// Módulo `reclamos`: alta de reclamos, "Mis reclamos" y anulación.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export {
  crearReclamo,
  pedirUrlDeSubidaDeFoto,
  type ResultadoCrearReclamo,
  type ResultadoUrlDeSubida,
} from "./actions";
export { PantallaMisReclamos } from "./components/pantalla-mis-reclamos";
export { PantallaNuevoReclamo } from "./components/pantalla-nuevo-reclamo";
export { obtenerCategoriasParaReclamar, obtenerMisReclamos, type CategoriaParaReclamar, type MiReclamo } from "./queries";
export {
  ESTADO_ANULABLE,
  ESTADO_INICIAL,
  MAX_FOTOS,
  MIN_FOTOS,
  puedeAnular,
  TAMANO_MAXIMO_FOTO,
  TIPOS_FOTO_PERMITIDOS,
  validarFotos,
  type FotoAValidar,
  type ResultadoValidacionFotos,
} from "./rules";
export {
  LARGO_MAXIMO_DESCRIPCION,
  LARGO_MAXIMO_DIRECCION,
  type DatosNuevoReclamo,
} from "./schema";
