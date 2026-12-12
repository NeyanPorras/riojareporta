import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaMiReclamo } from "@/modules/reclamos";

export const metadata: Metadata = {
  title: "Mi reclamo · RiojaReporta",
};

// Pantalla 6 (docs/pantallas.md): el detalle de un reclamo del vecino, con su historial. La pantalla
// lee la sesión y el reclamo en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function DetalleDeMiReclamo({ params }: PageProps<"/mis-reclamos/[id]">) {
  return (
    <Suspense fallback={null}>
      <PantallaMiReclamo id={params.then((parametros) => parametros.id)} />
    </Suspense>
  );
}
