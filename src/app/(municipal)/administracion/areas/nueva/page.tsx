import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaNuevaArea } from "@/modules/gestion";

export const metadata: Metadata = {
  title: "Nueva área · Administración · RiojaReporta",
};

export default function NuevaArea() {
  return (
    <Suspense fallback={null}>
      <PantallaNuevaArea />
    </Suspense>
  );
}
