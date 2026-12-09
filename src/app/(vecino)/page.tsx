import { PantallaMapa } from "@/modules/mapa";

// Pantalla principal del vecino (docs/pantallas.md): el mapa con los reclamos, filtrable por categoría.
export default function Inicio({ searchParams }: PageProps<"/">) {
  return <PantallaMapa categoria={searchParams.then((parametros) => parametros.categoria)} />;
}
