import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaPerfil } from "@/modules/auth";
import { ConPestanas } from "../con-pestanas";

export const metadata: Metadata = {
  title: "Perfil · RiojaReporta",
};

// La pantalla lee la sesión en cada pedido, así que va dentro de un Suspense (cacheComponents).
// La barra de pestañas va adentro de la pantalla: solo la ve un vecino, porque un operador o un
// administrador también puede abrir el perfil (#214).
export default function Perfil() {
  return (
    <Suspense fallback={null}>
      <PantallaPerfil conBarraDelVecino={(pantalla) => <ConPestanas>{pantalla}</ConPestanas>} />
    </Suspense>
  );
}
