import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaNuevaCategoria } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Nueva categoría · Administración · RiojaReporta",
};

export default function NuevaCategoria() {
  return (
    <Suspense fallback={null}>
      <PantallaNuevaCategoria />
    </Suspense>
  );
}
