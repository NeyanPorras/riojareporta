import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaNuevoOperador } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Nuevo operador · Administración · RiojaReporta",
};

export default function NuevoOperador() {
  return (
    <Suspense fallback={null}>
      <PantallaNuevoOperador />
    </Suspense>
  );
}
