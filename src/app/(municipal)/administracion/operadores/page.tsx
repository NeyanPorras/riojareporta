import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaOperadores } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Operadores · Administración · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function Operadores() {
  return (
    <Suspense fallback={null}>
      <PantallaOperadores />
    </Suspense>
  );
}
