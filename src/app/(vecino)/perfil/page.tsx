import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaPerfil } from "@/modules/auth";
import { ConPestanas } from "../con-pestanas";

export const metadata: Metadata = {
  title: "Perfil · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
export default function Perfil() {
  return (
    <ConPestanas>
      <Suspense fallback={null}>
        <PantallaPerfil />
      </Suspense>
    </ConPestanas>
  );
}
