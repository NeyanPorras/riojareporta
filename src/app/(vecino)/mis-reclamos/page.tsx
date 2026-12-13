import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaMisReclamos } from "@/modules/reclamos";
import { ConPestanas } from "../con-pestanas";

export const metadata: Metadata = {
  title: "Mis reclamos · RiojaReporta",
};

// La pantalla lee la sesión y los reclamos en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function MisReclamos() {
  return (
    <ConPestanas>
      <Suspense fallback={null}>
        <PantallaMisReclamos />
      </Suspense>
    </ConPestanas>
  );
}
