"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/utils";
import type { CategoriaParaReclamar } from "../queries";
import type { UbicacionDelReclamo } from "../schema";
import { PasoUbicacion } from "./paso-ubicacion";

// Pantalla 4, Nuevo reclamo, en 5 pasos (docs/pantallas.md). Es una sola página: los datos que el
// vecino va cargando quedan en memoria (`BorradorReclamo`) hasta el envío final (R8), y cada paso
// muestra solo su parte. Así las fotos (R6) no salen del navegador hasta que se confirma el reclamo.
// Cada tarea agrega su paso: R6 las fotos, R7 la ubicación y R8 la descripción y la confirmación.

const PASOS = ["Categoría", "Fotos", "Ubicación", "Descripción", "Confirmar"] as const;

/** Lo que el vecino lleva cargado. Cada paso agrega su dato. */
export type BorradorReclamo = { categoriaId?: number; ubicacion?: UbicacionDelReclamo };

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
      {paso === 2 && <PasoPendiente titulo="Fotos (mínimo 1, máximo 3)" alSeguir={() => setPaso(3)} />}
      {paso === 3 && (
        <PasoUbicacion
          ubicacion={borrador.ubicacion}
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

// Lugar del paso que todavía no está hecho. Lo reemplaza la tarea de cada paso (R6 y R8).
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
