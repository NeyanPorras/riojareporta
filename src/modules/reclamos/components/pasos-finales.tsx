"use client";

import { useState } from "react";
import { Button } from "@/shared/ui/button";
import type { ResultadoCrearReclamo } from "../actions";
import { datosParaEnviar, type BorradorReclamo } from "../borrador";
import { LARGO_MAXIMO_DESCRIPCION, LARGO_MAXIMO_DIRECCION, type DatosNuevoReclamo } from "../schema";

// Pantalla 4, pasos 4 y 5 del nuevo reclamo (R8): la descripción y la dirección, y la confirmación
// con el envío. Los dos textos son opcionales, como en `esquemaNuevoReclamo`.

const campo = "w-full rounded-lg border bg-background px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Paso 4: contar el problema y, si quiere, la dirección o una referencia del lugar. */
export function PasoDescripcion({
  borrador,
  alCambiar,
  alSeguir,
}: {
  borrador: BorradorReclamo;
  alCambiar: (cambio: Pick<BorradorReclamo, "descripcion"> | Pick<BorradorReclamo, "direccion">) => void;
  alSeguir: () => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Descripción</h2>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Descripción (opcional)
        <textarea
          rows={5}
          maxLength={LARGO_MAXIMO_DESCRIPCION}
          placeholder="Contá brevemente el problema…"
          className={campo}
          value={borrador.descripcion ?? ""}
          onChange={(evento) => alCambiar({ descripcion: evento.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Dirección o referencia (opcional)
        <input
          type="text"
          maxLength={LARGO_MAXIMO_DIRECCION}
          placeholder="Por ejemplo: Av. Ortiz de Ocampo y Bolívar"
          autoComplete="off"
          className={campo}
          value={borrador.direccion ?? ""}
          onChange={(evento) => alCambiar({ direccion: evento.target.value })}
        />
      </label>
      <Button className="h-12 w-full text-base" onClick={alSeguir}>
        Siguiente
      </Button>
    </section>
  );
}

const ERROR_DE_CONEXION = "No se pudo enviar el reclamo. Probá de nuevo en unos minutos.";
const FALTAN_DATOS = "Faltan datos del reclamo. Volvé a los pasos anteriores.";

/**
 * Paso 5: el resumen de lo cargado y el envío. `enviar` es la acción `crearReclamo`; si crea el
 * reclamo, `alCrear` recibe su número. Si no, se muestra el mensaje del servidor y se puede volver
 * a intentar. Después de crearlo, el botón queda deshabilitado mientras se abre el reclamo, para
 * que no se envíe dos veces.
 */
export function PasoConfirmar({
  borrador,
  categoria,
  enviar,
  alCrear,
}: {
  borrador: BorradorReclamo;
  categoria?: string;
  enviar: (datos: DatosNuevoReclamo) => Promise<ResultadoCrearReclamo>;
  alCrear: (id: number) => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string>();
  const fotos = borrador.fotos ?? [];
  const direccion = borrador.direccion?.trim();
  const descripcion = borrador.descripcion?.trim();

  async function alEnviar() {
    const datos = datosParaEnviar(borrador);
    if (!datos) {
      setError(FALTAN_DATOS);
      return;
    }
    setError(undefined);
    setEnviando(true);
    let resultado: ResultadoCrearReclamo;
    try {
      resultado = await enviar(datos);
    } catch {
      resultado = { ok: false, mensaje: ERROR_DE_CONEXION };
    }
    if (resultado.ok) {
      alCrear(resultado.id);
      return;
    }
    setError(resultado.mensaje);
    setEnviando(false);
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Revisá tu reclamo</h2>
      <p>
        Categoría: <strong>{categoria}</strong>
      </p>
      {fotos.length > 0 && (
        <ul aria-label="Fotos del reclamo" className="grid grid-cols-3 gap-2">
          {fotos.map((foto, i) => (
            <li key={foto.enlace}>
              {/* Vista previa local (blob:), que `next/image` no optimiza. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto.vistaPrevia} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
            </li>
          ))}
        </ul>
      )}
      <p className="flex gap-2">
        <span aria-hidden="true">📍</span>
        {direccion ? <span>{direccion}</span> : <span className="text-muted-foreground">Sin dirección: queda el lugar que marcaste en el mapa.</span>}
      </p>
      {descripcion ? (
        <p className="whitespace-pre-line">{descripcion}</p>
      ) : (
        <p className="text-muted-foreground">Sin descripción.</p>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button className="h-12 w-full text-base" disabled={enviando} onClick={alEnviar}>
        {enviando ? "Enviando…" : "Enviar reclamo"}
      </Button>
    </section>
  );
}
