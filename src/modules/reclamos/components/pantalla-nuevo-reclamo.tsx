import { requerirSesion } from "@/shared/auth";
import { obtenerCategoriasParaReclamar } from "../queries";
import { NuevoReclamo } from "./nuevo-reclamo";

/**
 * Pantalla 4, Nuevo reclamo. Pide sesión: sin sesión, `requerirSesion` lleva al ingreso.
 * Qué roles pueden enviar un reclamo lo controla la acción que lo crea (R4), en el servidor.
 */
export async function PantallaNuevoReclamo() {
  await requerirSesion();
  const categorias = await obtenerCategoriasParaReclamar();
  return <NuevoReclamo categorias={categorias} />;
}
