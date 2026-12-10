import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaPerfil } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Perfil · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function Perfil() {
  return (
    <Suspense fallback={null}>
      <PantallaPerfil />
    </Suspense>
  );
}
