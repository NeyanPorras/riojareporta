"use client";

import Link from "next/link";
import { Button } from "@/shared/ui/button";
import { RUTA_DESPUES_DE_ENTRAR, textosDelError } from "../rules";

type Props = {
  /** Lo que se lanzó, tal como lo recibe `app/error.tsx`. */
  error: unknown;
  /** Vuelve a pedir y dibujar la pantalla que falló. */
  retry: () => void;
};

/**
 * Pantalla que reemplaza a la que falló, dentro del diseño de la app (`app/error.tsx`). Si el
 * usuario no tenía permiso, se lo dice; si no, muestra un mensaje genérico, sin detalles internos.
 * "Volver al inicio" pasa por `RUTA_DESPUES_DE_ENTRAR`, que lleva a cada uno a la pantalla
 * principal de su rol, el que tenga ahora.
 */
export function PantallaDeError({ error, retry }: Props) {
  const { titulo, explicacion, sePuedeReintentar } = textosDelError(error);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-lg font-semibold">{titulo}</h1>
      <p className="text-sm text-muted-foreground">{explicacion}</p>
      {sePuedeReintentar && <Button onClick={retry}>Probar de nuevo</Button>}
      <Link href={RUTA_DESPUES_DE_ENTRAR} className="text-sm font-medium underline underline-offset-4">
        Volver al inicio
      </Link>
    </main>
  );
}
