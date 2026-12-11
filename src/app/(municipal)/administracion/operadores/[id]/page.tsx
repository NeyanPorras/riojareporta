import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaEditarOperador } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Editar operador · Administración · RiojaReporta",
};

export default function EditarOperador({ params }: PageProps<"/administracion/operadores/[id]">) {
  return (
    <Suspense fallback={null}>
      <PantallaEditarOperador id={params.then((parametros) => parametros.id)} />
    </Suspense>
  );
}
