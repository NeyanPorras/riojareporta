import type { Metadata } from "next";
import { PantallaDetalleReclamo } from "@/modules/mapa";

export const metadata: Metadata = {
  title: "Detalle de reclamo · RiojaReporta",
};

// Pantalla 3 (docs/pantallas.md): el detalle de un reclamo del mapa. La pantalla espera el número
// dentro de su propio Suspense (cacheComponents), así el encabezado se muestra enseguida.
export default function DetalleReclamo({ params }: PageProps<"/reclamos/[id]">) {
  return <PantallaDetalleReclamo id={params.then((parametros) => parametros.id)} />;
}
