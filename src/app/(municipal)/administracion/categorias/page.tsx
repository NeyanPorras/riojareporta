import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaCategorias } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Categorías · Administración · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function Categorias() {
  return (
    <Suspense fallback={null}>
      <PantallaCategorias />
    </Suspense>
  );
}
