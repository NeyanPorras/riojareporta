import { redirect } from "next/navigation";
import { requerirRolEnPantalla } from "@/modules/auth";
import { crearCategoria, editarCategoria } from "../actions";
import { obtenerAreasParaElegir, obtenerCategoria } from "../queries";
import { RUTA_CATEGORIAS } from "../rules";
import { FormularioCategoria } from "./formulario-categoria";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/** Alta de una categoría (G8), desde "+ Nueva categoría". Solo para administradores. */
export async function PantallaNuevaCategoria() {
  await requerirRolEnPantalla("administrador");
  const areas = await obtenerAreasParaElegir();
  return (
    <MarcoDeAdministracion seccion="Categorías">
      <h2 className="text-lg font-semibold">Nueva categoría</h2>
      <FormularioCategoria accion={crearCategoria} areas={areas} textoDelBoton="Crear categoría" />
    </MarcoDeAdministracion>
  );
}

/**
 * Edición de una categoría (G8): su nombre y el área que la atiende. Solo para administradores.
 * `id` es el de la dirección (`/administracion/categorias/<id>`): si no es una categoría, vuelve a la
 * tabla, igual que `editarCategoria`.
 */
export async function PantallaEditarCategoria({ id }: { id: Promise<string> }) {
  await requerirRolEnPantalla("administrador");
  const valor = await id;
  const categoria = /^[1-9]\d{0,8}$/.test(valor) ? await obtenerCategoria(Number(valor)) : undefined;
  if (!categoria) redirect(RUTA_CATEGORIAS);
  const areas = await obtenerAreasParaElegir(categoria.areaId);
  return (
    <MarcoDeAdministracion seccion="Categorías">
      <h2 className="text-lg font-semibold">Editar categoría</h2>
      <FormularioCategoria
        accion={editarCategoria.bind(null, categoria.id)}
        areas={areas}
        inicial={{ nombre: categoria.nombre, areaId: categoria.areaId }}
        textoDelBoton="Guardar cambios"
      />
    </MarcoDeAdministracion>
  );
}
