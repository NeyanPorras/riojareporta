import type { Metadata } from "next";
import { Suspense } from "react";
import { CargandoGestion, PantallaGestion } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Gestión de reclamo · RiojaReporta",
};

// Pantalla 9 (docs/pantallas.md): la gestión de un reclamo de la bandeja. La pantalla lee la sesión
// y el reclamo en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function GestionDeReclamo({ params }: PageProps<"/bandeja/[id]">) {
  return (
    <Suspense fallback={<CargandoGestion />}>
      <PantallaGestion id={params.then((parametros) => parametros.id)} />
    </Suspense>
  );
}
