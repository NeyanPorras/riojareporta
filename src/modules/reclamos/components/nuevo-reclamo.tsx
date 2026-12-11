"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/utils";
import { pedirUrlDeSubidaDeFoto } from "../actions";
import { comprimirFoto } from "../comprimir-foto";
import type { CategoriaParaReclamar } from "../queries";
import { MAX_FOTOS, MIN_FOTOS, validarFotos } from "../rules";
import { agregarFotos, subirAUrlFirmada, type DependenciasSubida, type FotoSubida } from "../subir-fotos";
import type { UbicacionDelReclamo } from "../schema";
import { PasoUbicacion } from "./paso-ubicacion";

// Pantalla 4, Nuevo reclamo, en 5 pasos (docs/pantallas.md). Es una sola página: los datos que el
// vecino va cargando quedan en memoria (`BorradorReclamo`) hasta el envío final (R8), y cada paso
// muestra solo su parte. Las fotos son la excepción: se suben en el paso 2 (R6), así el borrador
// guarda solo sus enlaces y el envío final no tiene que mandar archivos.
// Cada tarea agrega su paso: R6 las fotos, R7 la ubicación y R8 la descripción y la confirmación.

const PASOS = ["Categoría", "Fotos", "Ubicación", "Descripción", "Confirmar"] as const;

/** Lo que el vecino lleva cargado. Cada paso agrega su dato. */
export type BorradorReclamo = { categoriaId?: number; fotos?: FotoSubida[]; ubicacion?: UbicacionDelReclamo };

export function NuevoReclamo({ categorias }: { categorias: CategoriaParaReclamar[] }) {
  const [paso, setPaso] = useState(1);
  const [borrador, setBorrador] = useState<BorradorReclamo>({});

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-4">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {paso === 1 ? (
            <Link href="/" aria-label="Volver" className="rounded-lg p-2 hover:bg-muted">
              ←
            </Link>
          ) : (
            <button type="button" aria-label="Volver" className="rounded-lg p-2 hover:bg-muted" onClick={() => setPaso(paso - 1)}>
              ←
            </button>
          )}
          <h1 className="flex-1 text-lg font-semibold">Nuevo reclamo</h1>
          <p className="text-sm text-muted-foreground">
            <span aria-hidden="true">
              {paso}/{PASOS.length}
            </span>
            <span className="sr-only">
              Paso {paso} de {PASOS.length}
            </span>
          </p>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {PASOS.map((nombre, i) => (
            <span key={nombre} className={cn("h-1 flex-1 rounded-full", i < paso ? "bg-primary" : "bg-muted")} />
          ))}
        </div>
      </header>

      {paso === 1 && (
        <PasoCategoria
          categorias={categorias}
          elegida={borrador.categoriaId}
          alElegir={(categoriaId) => {
            setBorrador((anterior) => ({ ...anterior, categoriaId }));
            setPaso(2);
          }}
        />
      )}
      {paso === 2 && (
        <PasoFotos
          fotos={borrador.fotos ?? []}
          alCambiar={(fotos) => setBorrador((actual) => ({ ...actual, fotos }))}
          alSeguir={() => setPaso(3)}
        />
      )}
      {paso === 3 && (
        <PasoUbicacion
          ubicacion={borrador.ubicacion}
          categoria={categorias.find((categoria) => categoria.id === borrador.categoriaId)}
          alCambiar={(ubicacion) => setBorrador((anterior) => ({ ...anterior, ubicacion }))}
          alSeguir={() => setPaso(4)}
        />
      )}
      {paso === 4 && <PasoPendiente titulo="Descripción" />}
    </main>
  );
}

function PasoCategoria({
  categorias,
  elegida,
  alElegir,
}: {
  categorias: CategoriaParaReclamar[];
  elegida?: number;
  alElegir: (categoriaId: number) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">¿Qué querés reportar?</h2>
      <div role="group" aria-label="Categorías" className="flex flex-col gap-2">
        {categorias.map((categoria) => (
          <Button
            key={categoria.id}
            variant={categoria.id === elegida ? "default" : "outline"}
            aria-pressed={categoria.id === elegida}
            className="h-12 w-full justify-start text-base"
            onClick={() => alElegir(categoria.id)}
          >
            {categoria.nombre}
          </Button>
        ))}
      </div>
    </section>
  );
}

// Lo que `agregarFotos` usa en el navegador: la compresión de R3, la acción de B11 y un PUT a la URL firmada.
const SUBIDA_EN_EL_NAVEGADOR: DependenciasSubida = {
  comprimir: comprimirFoto,
  pedirUrl: pedirUrlDeSubidaDeFoto,
  subir: subirAUrlFirmada,
  vistaPrevia: (foto) => URL.createObjectURL(foto),
};

// Aviso cuando todavía no hay fotos: el mismo mensaje de `validarFotos`, que también usa el servidor.
const sinFotos = validarFotos([]);
const AVISO_SIN_FOTOS = sinFotos.ok ? "" : sinFotos.error;

/**
 * Paso 2: sacar o elegir de 1 a 3 fotos. Cada foto se comprime y se sube apenas se elige;
 * no se puede seguir sin al menos una ni mientras se está subiendo.
 */
function PasoFotos({
  fotos,
  alCambiar,
  alSeguir,
}: {
  fotos: FotoSubida[];
  alCambiar: (fotos: FotoSubida[]) => void;
  alSeguir: () => void;
}) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string>();
  const faltanFotos = fotos.length < MIN_FOTOS;
  const quedanLugares = fotos.length < MAX_FOTOS;

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(evento.target.files ?? []);
    // Se vacía el campo para poder elegir de nuevo la misma foto si falló.
    evento.target.value = "";
    if (archivos.length === 0) return;

    setError(undefined);
    setSubiendo(true);
    try {
      const resultado = await agregarFotos(fotos, archivos, SUBIDA_EN_EL_NAVEGADOR);
      if (resultado.subidas.length > 0) alCambiar([...fotos, ...resultado.subidas]);
      setError(resultado.error);
    } catch {
      setError("No se pudieron subir las fotos. Probá de nuevo en unos minutos.");
    } finally {
      setSubiendo(false);
    }
  }

  function quitar(indice: number) {
    URL.revokeObjectURL(fotos[indice].vistaPrevia);
    alCambiar(fotos.filter((_, i) => i !== indice));
    setError(undefined);
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Fotos (mínimo {MIN_FOTOS}, máximo {MAX_FOTOS})</h2>
      <p className="text-sm text-muted-foreground">Sacá o elegí fotos donde se vea bien el problema.</p>

      {fotos.length > 0 && (
        <ul aria-label="Fotos del reclamo" className="grid grid-cols-3 gap-2">
          {fotos.map((foto, i) => (
            <li key={foto.enlace} className="relative">
              {/* Vista previa local (blob:), que `next/image` no optimiza. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto.vistaPrevia} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
              <button
                type="button"
                aria-label={`Quitar foto ${i + 1}`}
                disabled={subiendo}
                className="absolute top-1 right-1 rounded-full bg-background/90 px-2 text-sm shadow"
                onClick={() => quitar(i)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {quedanLugares && (
        <div className="flex flex-col gap-2">
          <CampoFoto etiqueta="Sacar foto" deshabilitado={subiendo} alElegir={alElegir} camara />
          <CampoFoto etiqueta="Elegir de la galería" deshabilitado={subiendo} alElegir={alElegir} />
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {fotos.length} de {MAX_FOTOS} fotos
      </p>
      {subiendo && <p role="status">Subiendo fotos…</p>}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button className="h-12 w-full text-base" disabled={faltanFotos || subiendo} onClick={alSeguir}>
        Siguiente
      </Button>
      {faltanFotos && !error && (
        <p className="text-center text-sm text-muted-foreground">{AVISO_SIN_FOTOS}</p>
      )}
    </section>
  );
}

/**
 * Botón para sacar o elegir fotos. Es un `<label>` con el campo de archivo adentro, así el
 * botón abre la cámara o la galería sin JavaScript extra. `camara` abre directo la cámara del celular.
 */
function CampoFoto({
  etiqueta,
  deshabilitado,
  alElegir,
  camara = false,
}: {
  etiqueta: string;
  deshabilitado: boolean;
  alElegir: (evento: ChangeEvent<HTMLInputElement>) => void;
  camara?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex h-12 w-full cursor-pointer items-center justify-center rounded-lg border text-base font-medium hover:bg-muted",
        "focus-within:ring-2 focus-within:ring-ring",
        deshabilitado && "pointer-events-none opacity-50",
      )}
    >
      {etiqueta}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={deshabilitado}
        onChange={alElegir}
        {...(camara ? { capture: "environment" as const } : { multiple: true })}
      />
    </label>
  );
}

// Lugar del paso que todavía no está hecho. Lo reemplaza la tarea de cada paso (R8).
// `alSeguir` deja pasar al paso siguiente mientras tanto, para poder llegar a los que ya están hechos.
function PasoPendiente({ titulo, alSeguir }: { titulo: string; alSeguir?: () => void }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{titulo}</h2>
      <p className="text-sm text-muted-foreground">Este paso todavía está en desarrollo.</p>
      {alSeguir && (
        <Button className="h-12 w-full text-base" onClick={alSeguir}>
          Siguiente
        </Button>
      )}
    </section>
  );
}
