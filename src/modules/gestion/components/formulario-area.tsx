"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/shared/ui/button";
import type { EstadoDelFormularioDeArea } from "../actions";
import { LARGO_MAXIMO_DEL_NOMBRE_DE_AREA, RUTA_AREAS } from "../rules";
import { Campo, estiloDelCampo } from "./campo-del-formulario";

type Props = {
  /** `crearArea`, o `editarArea` con el id ya puesto. */
  accion: (anterior: EstadoDelFormularioDeArea, datos: FormData) => Promise<EstadoDelFormularioDeArea>;
  /** El nombre que ya tiene el área, al editarla. */
  nombreInicial?: string;
  textoDelBoton: string;
};

/**
 * Formulario de alta y edición de un área (G9). Lo revisa el servidor: si el nombre no está bien,
 * muestra el error al lado del campo y conserva lo que se había escrito.
 */
export function FormularioArea({ accion, nombreInicial, textoDelBoton }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const nombre = estado.valores?.nombre ?? nombreInicial ?? "";

  return (
    // `key`: después de un error, el formulario se vuelve a armar con lo que se había escrito.
    <form key={JSON.stringify(estado.valores)} action={enviar} className="flex max-w-md flex-col gap-4">
      <Campo etiqueta="Nombre" error={estado.errores?.nombre} id="nombre">
        <input
          id="nombre"
          name="nombre"
          defaultValue={nombre}
          required
          maxLength={LARGO_MAXIMO_DEL_NOMBRE_DE_AREA}
          autoComplete="off"
          aria-invalid={estado.errores?.nombre ? true : undefined}
          aria-describedby={estado.errores?.nombre ? "nombre-error" : undefined}
          className={estiloDelCampo}
        />
      </Campo>
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="px-4" disabled={enviando}>
          {textoDelBoton}
        </Button>
        <Link href={RUTA_AREAS} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
