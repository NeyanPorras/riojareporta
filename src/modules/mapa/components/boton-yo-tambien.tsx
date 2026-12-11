"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui/button";
import { adherirAReclamo, type ResultadoAdhesion } from "../actions";

/**
 * El botón "Yo también" del detalle (M7). Al tocarlo, el vecino adhiere con `adherirAReclamo` (M6):
 * el botón queda marcado y la acción vuelve a cargar el detalle, así el contador sube.
 * Si la acción no lo deja adherir, muestra el motivo.
 */
export function BotonYoTambien({ reclamoId, adherido }: { reclamoId: number; adherido: boolean }) {
  const [resultado, adherir, enviando] = useActionState<ResultadoAdhesion | null>(
    () => adherirAReclamo(reclamoId),
    null,
  );
  const marcado = adherido || resultado?.ok === true;

  return (
    <div className="flex flex-col gap-2">
      <form action={adherir}>
        <Button type="submit" size="lg" className="w-full" aria-pressed={marcado} disabled={marcado || enviando}>
          {marcado && <span aria-hidden="true">✓</span>}
          Yo también
        </Button>
      </form>
      {marcado && <p className="text-sm text-muted-foreground">Adheriste a este reclamo.</p>}
      {resultado?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {resultado.mensaje}
        </p>
      )}
    </div>
  );
}
