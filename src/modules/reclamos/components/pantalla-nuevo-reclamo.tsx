import { requerirRolEnPantalla } from "@/modules/auth";
import { obtenerCategoriasParaReclamar } from "../queries";
import { NuevoReclamo } from "./nuevo-reclamo";

/**
 * Pantalla 4, Nuevo reclamo. La abre solo un vecino: otro rol vuelve a su pantalla principal, y sin
 * sesión va al ingreso (#226). Las acciones que suben las fotos y crean el reclamo (R4) también
 * controlan el rol, en el servidor.
 */
export async function PantallaNuevoReclamo() {
  await requerirRolEnPantalla("vecino");
  const categorias = await obtenerCategoriasParaReclamar();
  return <NuevoReclamo categorias={categorias} />;
}
