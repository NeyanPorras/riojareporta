import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaEditarArea } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Editar área · Administración · RiojaReporta",
};

export default function EditarArea({ params }: PageProps<"/administracion/areas/[id]">) {
  return (
    <Suspense fallback={null}>
      <PantallaEditarArea id={params.then((parametros) => parametros.id)} />
    </Suspense>
  );
}
