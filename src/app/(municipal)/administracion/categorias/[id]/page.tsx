import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaEditarCategoria } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Editar categoría · Administración · RiojaReporta",
};

export default function EditarCategoria({ params }: PageProps<"/administracion/categorias/[id]">) {
  return (
    <Suspense fallback={null}>
      <PantallaEditarCategoria id={params.then((parametros) => parametros.id)} />
    </Suspense>
  );
}
