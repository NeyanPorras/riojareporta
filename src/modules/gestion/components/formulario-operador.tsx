"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/shared/ui/button";
import type { EstadoDelFormularioDeOperador } from "../actions";
import type { AreaParaElegir } from "../queries";
import { RUTA_OPERADORES } from "../rules";
import { Campo, estiloDelCampo } from "./campo";

type Props = {
  /** `crearOperador`, o `editarOperador` con el id ya puesto. */
  accion: (anterior: EstadoDelFormularioDeOperador, datos: FormData) => Promise<EstadoDelFormularioDeOperador>;
  areas: AreaParaElegir[];
  /** El operador que se edita. Sin él, es el alta: se pide el correo del usuario. */
  operador?: { nombre: string; correo: string; areaId: number };
  textoDelBoton: string;
};

/**
 * Formulario de alta y edición de un operador (G10). En el alta se escribe el correo del usuario y
 * se elige el área; al editar, solo el área. Lo revisa el servidor: si algo no está bien, muestra
 * el error al lado del campo y conserva lo que se había escrito.
 */
export function FormularioOperador({ accion, areas, operador, textoDelBoton }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const correo = estado.valores?.correo ?? "";
  const areaId = estado.valores?.areaId ?? (operador ? String(operador.areaId) : "");

  return (
    // `key`: después de un error, el formulario se vuelve a armar con lo que se había escrito.
    <form key={JSON.stringify(estado.valores)} action={enviar} className="flex max-w-md flex-col gap-4">
      {operador ? (
        <p className="text-sm">
          <span className="font-medium">{operador.nombre}</span>{" "}
          <span className="text-muted-foreground">({operador.correo})</span>
        </p>
      ) : (
        <Campo
          etiqueta="Correo del usuario"
          ayuda="El correo con el que entra a RiojaReporta. Tiene que haber entrado al menos una vez con Google."
          error={estado.errores?.correo}
          id="correo"
        >
          <input
            id="correo"
            name="correo"
            type="email"
            defaultValue={correo}
            required
            autoComplete="off"
            aria-invalid={estado.errores?.correo ? true : undefined}
            aria-describedby={estado.errores?.correo ? "correo-ayuda correo-error" : "correo-ayuda"}
            className={estiloDelCampo}
          />
        </Campo>
      )}
      <Campo etiqueta="Área" error={estado.errores?.areaId} id="areaId">
        <select
          id="areaId"
          name="areaId"
          defaultValue={areaId}
          required
          aria-invalid={estado.errores?.areaId ? true : undefined}
          aria-describedby={estado.errores?.areaId ? "areaId-error" : undefined}
          className={estiloDelCampo}
        >
          <option value="" disabled>
            Elegí un área
          </option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.nombre}
            </option>
          ))}
        </select>
      </Campo>
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="px-4" disabled={enviando}>
          {textoDelBoton}
        </Button>
        <Link href={RUTA_OPERADORES} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
