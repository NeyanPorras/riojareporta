"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/shared/ui/button";
import type { EstadoDelFormulario } from "../actions";
import type { AreaParaElegir } from "../queries";
import { LARGO_MAXIMO_DEL_NOMBRE, RUTA_CATEGORIAS } from "../rules";
import { Campo, estiloDelCampo } from "./campo-del-formulario";

type Props = {
  /** `crearCategoria`, o `editarCategoria` con el id ya puesto. */
  accion: (anterior: EstadoDelFormulario, datos: FormData) => Promise<EstadoDelFormulario>;
  areas: AreaParaElegir[];
  /** Lo que ya tiene la categoría, al editarla. */
  inicial?: { nombre: string; areaId: number };
  textoDelBoton: string;
};

/**
 * Formulario de alta y edición de una categoría (G8). Lo revisa el servidor: si algo no está bien,
 * muestra el error al lado del campo y conserva lo que se había escrito.
 */
export function FormularioCategoria({ accion, areas, inicial, textoDelBoton }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const nombre = estado.valores?.nombre ?? inicial?.nombre ?? "";
  const areaId = estado.valores?.areaId ?? (inicial ? String(inicial.areaId) : "");

  return (
    // `key`: después de un error, el formulario se vuelve a armar con lo que se había escrito.
    <form key={JSON.stringify(estado.valores)} action={enviar} className="flex max-w-md flex-col gap-4">
      <Campo etiqueta="Nombre" error={estado.errores?.nombre} id="nombre">
        <input
          id="nombre"
          name="nombre"
          defaultValue={nombre}
          required
          maxLength={LARGO_MAXIMO_DEL_NOMBRE}
          autoComplete="off"
          aria-invalid={estado.errores?.nombre ? true : undefined}
          aria-describedby={estado.errores?.nombre ? "nombre-error" : undefined}
          className={estiloDelCampo}
        />
      </Campo>
      <Campo etiqueta="Área que la atiende" error={estado.errores?.areaId} id="areaId">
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
        <Link href={RUTA_CATEGORIAS} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
