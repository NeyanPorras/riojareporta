import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/shared/ui/button";
import { Mapa } from "@/shared/ui/mapa";
import { cn } from "@/shared/ui/utils";
import { obtenerReclamosDelMapa } from "../queries";
import { marcadorDeReclamo } from "../rules";

/**
 * Pantalla 2, Mapa (docs/wireframes): la pantalla principal del vecino. Muestra los reclamos de
 * todos los vecinos como pines; tocar uno abre su detalle (M5). El botón "+ Nuevo reclamo" lleva
 * al formulario (pantalla 4).
 */
export function PantallaMapa() {
  return (
    <main className="relative flex h-dvh flex-col">
      <header className="flex items-center border-b px-4 py-3">
        <h1 className="text-lg font-semibold">RiojaReporta</h1>
      </header>
      {/* Los reclamos se leen de la base al pedir la página, así que solo el mapa espera. */}
      <Suspense fallback={<CargandoMapa />}>
        <MapaConReclamos />
      </Suspense>
      <Link
        href="/reclamos/nuevo"
        className={cn(buttonVariants({ size: "lg" }), "absolute right-4 bottom-12 z-10 h-11 px-4 shadow-lg")}
      >
        + Nuevo reclamo
      </Link>
    </main>
  );
}

async function MapaConReclamos() {
  const reclamos = await obtenerReclamosDelMapa();
  return <Mapa className="h-auto flex-1" marcadores={reclamos.map(marcadorDeReclamo)} />;
}

function CargandoMapa() {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted text-sm text-muted-foreground" role="status">
      Cargando el mapa…
    </div>
  );
}
