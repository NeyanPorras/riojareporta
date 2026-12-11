import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaAreas } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Áreas · Administración · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function Areas() {
  return (
    <Suspense fallback={null}>
      <PantallaAreas />
    </Suspense>
  );
}
