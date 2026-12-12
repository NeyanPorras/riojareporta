// Módulo `reclamos`: alta de reclamos, "Mis reclamos" y anulación.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export {
  anularReclamo,
  crearReclamo,
  pedirUrlDeSubidaDeFoto,
  type ResultadoAnularReclamo,
  type ResultadoCrearReclamo,
  type ResultadoUrlDeSubida,
} from "./actions";
export { PantallaMiReclamo } from "./components/pantalla-mi-reclamo";
export { PantallaMisReclamos } from "./components/pantalla-mis-reclamos";
export { PantallaNuevoReclamo } from "./components/pantalla-nuevo-reclamo";
export {
  obtenerCategoriasParaReclamar,
  obtenerMiReclamo,
  obtenerMisReclamos,
  type CategoriaParaReclamar,
  type DetalleDeMiReclamo,
  type MiReclamo,
} from "./queries";
export {
  direccionDeMiReclamo,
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
