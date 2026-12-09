import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaNuevoReclamo } from "@/modules/reclamos";

export const metadata: Metadata = {
  title: "Nuevo reclamo · RiojaReporta",
};

// La pantalla lee la sesión y las categorías en cada pedido, así que va dentro de un Suspense
// (cacheComponents). El fallback no copia la pantalla: ver docs/bitacora sobre Suspense y estado.
export default function NuevoReclamo() {
  return (
    <Suspense fallback={null}>
      <PantallaNuevoReclamo />
    </Suspense>
  );
}
