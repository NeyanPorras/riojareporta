"use client";

import { PantallaDeError } from "@/modules/auth/client";

// Se muestra cuando una pantalla falla, en lugar de la pantalla de error genérica de Next.js (#120).
// Por ejemplo, cuando una Server Action corta con `AccesoDenegado`. Tiene que ser un componente
// del navegador. No cubre `app/layout.tsx`: eso lo haría un `global-error.tsx`.
export default function ErrorDeLaApp({ error, retry }: { error: unknown; retry: () => void }) {
  return <PantallaDeError error={error} retry={retry} />;
}
