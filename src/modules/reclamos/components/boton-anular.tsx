"use client";

import { useState } from "react";
import { Button } from "@/shared/ui/button";
import type { ResultadoAnularReclamo } from "../actions";

const ERROR_DE_CONEXION = "No se pudo anular el reclamo. Probá de nuevo en unos minutos.";

/**
 * Botón "Anular reclamo" de la pantalla 6, Detalle de mi reclamo (R11). Anular es definitivo, así
 * que antes pide confirmación. `anular` es la acción `anularReclamo`: si anula, vuelve a dibujar la
 * pantalla, que ya no muestra este botón. Si no, se muestra su mensaje y se puede volver a intentar.
 * La pantalla lo muestra solo si el reclamo se puede anular (`puedeAnular`); la acción lo controla igual.
 */
export function BotonAnular({ id, anular }: { id: number; anular: (id: number) => Promise<ResultadoAnularReclamo> }) {
  const [confirmando, setConfirmando] = useState(false);
  const [anulando, setAnulando] = useState(false);
  const [error, setError] = useState<string>();

  async function alConfirmar() {
    setAnulando(true);
    let resultado: ResultadoAnularReclamo;
    try {
      resultado = await anular(id);
    } catch {
      resultado = { ok: false, mensaje: ERROR_DE_CONEXION };
    }
    // Si se anuló, la pantalla se vuelve a dibujar sin este botón: se queda en "Anulando…" hasta entonces.
    if (resultado.ok) return;
    setError(resultado.mensaje);
    setAnulando(false);
    setConfirmando(false);
  }

  return (
    <section className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {confirmando ? (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <p className="text-sm font-medium">¿Anular el reclamo {id}? No se puede deshacer.</p>
          <div className="flex gap-2">
            <Button variant="destructive" className="h-12 flex-1 text-base" disabled={anulando} onClick={alConfirmar}>
              {anulando ? "Anulando…" : "Sí, anular"}
            </Button>
            <Button variant="outline" className="h-12 flex-1 text-base" disabled={anulando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          className="h-12 w-full text-base"
          onClick={() => {
            setError(undefined);
            setConfirmando(true);
          }}
        >
          Anular reclamo
        </Button>
      )}
    </section>
  );
}
