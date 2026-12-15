import { ClipboardList, MapIcon, UserRound } from "lucide-react";
import { BarraDePestanas, type Pestana } from "@/shared/ui/barra-de-pestanas";

// Las pestañas de las pantallas principales del vecino (docs/wireframes): Mapa (pantalla 2),
// Mis reclamos (pantalla 5) y Perfil (pantalla 7). Los pasos del nuevo reclamo y los detalles no
// la muestran, como en el wireframe (#138).
const PESTANAS_DEL_VECINO: readonly Pestana[] = [
  { nombre: "Mapa", href: "/", icono: <MapIcon /> },
  { nombre: "Mis reclamos", href: "/mis-reclamos", icono: <ClipboardList /> },
  { nombre: "Perfil", href: "/perfil", icono: <UserRound /> },
];

/**
 * Pone la barra de pestañas abajo de una pantalla del vecino. La pantalla ocupa el resto del alto
 * y, si es más larga, se desplaza sin tapar la barra.
 */
export function ConPestanas({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <BarraDePestanas pestanas={PESTANAS_DEL_VECINO} etiqueta="Secciones" />
    </div>
  );
}
