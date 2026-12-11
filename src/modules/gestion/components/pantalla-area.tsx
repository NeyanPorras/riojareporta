import { redirect } from "next/navigation";
import { requerirRolEnPantalla } from "@/modules/auth";
import { crearArea, editarArea } from "../actions";
import { obtenerArea } from "../queries";
import { RUTA_AREAS } from "../rules";
import { FormularioArea } from "./formulario-area";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/** Alta de un área (G9), desde "+ Nueva área". Solo para administradores. */
export async function PantallaNuevaArea() {
  await requerirRolEnPantalla("administrador");
  return (
    <MarcoDeAdministracion seccion="Áreas">
      <h2 className="text-lg font-semibold">Nueva área</h2>
      <FormularioArea accion={crearArea} textoDelBoton="Crear área" />
    </MarcoDeAdministracion>
  );
}

/**
 * Edición del nombre de un área (G9). Solo para administradores. `id` es el de la dirección
 * (`/administracion/areas/<id>`): si no es un área, vuelve a la tabla, igual que `editarArea`.
 */
export async function PantallaEditarArea({ id }: { id: Promise<string> }) {
  await requerirRolEnPantalla("administrador");
  const valor = await id;
  const area = /^[1-9]\d{0,8}$/.test(valor) ? await obtenerArea(Number(valor)) : undefined;
  if (!area) redirect(RUTA_AREAS);
  return (
    <MarcoDeAdministracion seccion="Áreas">
      <h2 className="text-lg font-semibold">Editar área</h2>
      <FormularioArea accion={editarArea.bind(null, area.id)} nombreInicial={area.nombre} textoDelBoton="Guardar cambios" />
    </MarcoDeAdministracion>
  );
}
