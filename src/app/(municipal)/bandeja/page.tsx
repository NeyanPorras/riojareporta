import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaBandeja } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Bandeja · RiojaReporta",
};

// La pantalla lee la sesión y los filtros de la dirección en cada pedido, así que va dentro de un
// Suspense (cacheComponents).
export default function Bandeja({ searchParams }: PageProps<"/bandeja">) {
  return (
    <Suspense fallback={null}>
      <PantallaBandeja parametros={searchParams} />
    </Suspense>
  );
}
