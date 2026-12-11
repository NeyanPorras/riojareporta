"use client";

import { useActionState } from "react";
import type { EstadoReclamo } from "@/shared/db/schema";
import { Button } from "@/shared/ui/button";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import type { EstadoDelCambio } from "../actions";
import { avisoDeEstadoFinal, LARGO_MAXIMO_DE_LA_OBSERVACION } from "../rules";
import { Campo, estiloDelCampo } from "./campo";

type Props = {
  /** `cambiarEstado` con el número del reclamo ya puesto. */
  accion: (anterior: EstadoDelCambio, datos: FormData) => Promise<EstadoDelCambio>;
  estadoActual: EstadoReclamo;
  /** Los estados a los que puede pasar (`estadosSiguientes`). Vacía si el estado es final. */
  opciones: EstadoReclamo[];
};

/**
 * El formulario "Cambiar estado" de la pantalla 9 (G7): el nuevo estado y la observación, que es
 * obligatoria para rechazar. Lo revisa el servidor: si algo no está bien, muestra el error al lado
 * del campo y conserva lo que se había elegido y escrito. Después de guardar, la pantalla se vuelve
 * a dibujar con el estado nuevo, y el formulario ofrece los estados siguientes, o avisa que el
 * estado es final.
 */
export function FormularioCambioDeEstado({ accion, estadoActual, opciones }: Props) {
  const [resultado, enviar, enviando] = useActionState(accion, {});
  const { errores, valores } = resultado;

  return (
    <div className="flex flex-col gap-3">
      {opciones.length === 0 ? (
        <p className="text-sm text-muted-foreground">{avisoDeEstadoFinal(estadoActual)}</p>
      ) : (
        // `key`: con el estado nuevo, o después de un error, el formulario se vuelve a armar: limpio,
        // o con lo que se había elegido y escrito.
        <form
          key={`${estadoActual} ${JSON.stringify(valores)}`}
          action={enviar}
          className="flex flex-col gap-4"
        >
          <Campo etiqueta="Nuevo estado" id="estado" error={errores?.estado}>
            <select
              id="estado"
              name="estado"
              defaultValue={valores?.estado ?? opciones[0]}
              aria-invalid={errores?.estado ? true : undefined}
              aria-describedby={errores?.estado ? "estado-error" : undefined}
              className={estiloDelCampo}
            >
              {opciones.map((estado) => (
                <option key={estado} value={estado}>
                  {NOMBRE_DEL_ESTADO[estado]}
                </option>
              ))}
            </select>
          </Campo>
          <Campo
            etiqueta="Observación"
            ayuda="Obligatoria para rechazar el reclamo."
            id="observacion"
            error={errores?.observacion}
          >
            <textarea
              id="observacion"
              name="observacion"
              defaultValue={valores?.observacion ?? ""}
              rows={3}
              maxLength={LARGO_MAXIMO_DE_LA_OBSERVACION}
              aria-invalid={errores?.observacion ? true : undefined}
              aria-describedby={errores?.observacion ? "observacion-ayuda observacion-error" : "observacion-ayuda"}
              className={`${estiloDelCampo} h-auto py-2`}
            />
          </Campo>
          <Button type="submit" size="lg" className="self-start px-4" disabled={enviando}>
            {enviando ? "Guardando…" : "Guardar cambio"}
          </Button>
        </form>
      )}
      {resultado.mensaje && (
        <p
          role={resultado.ok ? "status" : "alert"}
          className={resultado.ok ? "text-sm" : "text-sm text-destructive"}
        >
          {resultado.mensaje}
        </p>
      )}
    </div>
  );
}
