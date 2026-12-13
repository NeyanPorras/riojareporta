import { PantallaMapa } from "@/modules/mapa";
import { ConPestanas } from "./con-pestanas";

// Pantalla principal del vecino (docs/pantallas.md): el mapa con los reclamos, filtrable por categoría.
export default function Inicio({ searchParams }: PageProps<"/">) {
  return (
    <ConPestanas>
      <PantallaMapa categoria={searchParams.then((parametros) => parametros.categoria)} />
    </ConPestanas>
  );
}
