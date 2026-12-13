import type { Metadata } from "next";
import { Suspense } from "react";
import { DespuesDeEntrar } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Entrando · RiojaReporta",
};

// Después de entrar, Google y el formulario de correo traen al usuario acá, y desde acá va a la
// pantalla principal de su rol (A6), o al reclamo del que vino el vecino (`?volver=`, #157). La sesión se lee en cada pedido, así que va dentro de un
// Suspense (cacheComponents).
export default function Continuar({ searchParams }: PageProps<"/ingreso/continuar">) {
  return (
    <Suspense fallback={<p className="p-6 text-center text-sm text-muted-foreground">Entrando…</p>}>
      <DespuesDeEntrar volver={searchParams.then((parametros) => parametros.volver)} />
    </Suspense>
  );
}
