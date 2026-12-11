import { redirect } from "next/navigation";
import { requerirRolEnPantalla } from "@/modules/auth";
import { crearOperador, editarOperador } from "../actions";
import { obtenerAreasParaElegir, obtenerOperador } from "../queries";
import { RUTA_OPERADORES } from "../rules";
import { FormularioOperador } from "./formulario-operador";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/**
 * Alta de un operador (G10), desde "+ Nuevo operador": el administrador escribe el correo de un
 * usuario ya registrado y elige su área entre las activas. Solo para administradores.
 */
export async function PantallaNuevoOperador() {
  await requerirRolEnPantalla("administrador");
  const areas = await obtenerAreasParaElegir();
  return (
    <MarcoDeAdministracion seccion="Operadores">
      <h2 className="text-lg font-semibold">Nuevo operador</h2>
      <FormularioOperador accion={crearOperador} areas={areas} textoDelBoton="Hacer operador" />
    </MarcoDeAdministracion>
  );
}

/**
 * Cambio del área de un operador (G10). Solo para administradores. `id` es el de la dirección
 * (`/administracion/operadores/<id>`): si no es un operador, vuelve a la tabla, igual que `editarOperador`.
 */
export async function PantallaEditarOperador({ id }: { id: Promise<string> }) {
  await requerirRolEnPantalla("administrador");
  const valor = decodeURIComponent(await id);
  const operador = valor.length <= 100 ? await obtenerOperador(valor) : undefined;
  if (!operador) redirect(RUTA_OPERADORES);
  // También el área que ya tiene, aunque esté dada de baja, para no cambiarla sin querer (G9).
  const areas = await obtenerAreasParaElegir(operador.areaId);
  return (
    <MarcoDeAdministracion seccion="Operadores">
      <h2 className="text-lg font-semibold">Editar operador</h2>
      <FormularioOperador
        accion={editarOperador.bind(null, operador.id)}
        areas={areas}
        operador={{ nombre: operador.nombre, correo: operador.correo, areaId: operador.areaId }}
        textoDelBoton="Guardar cambios"
      />
    </MarcoDeAdministracion>
  );
}
