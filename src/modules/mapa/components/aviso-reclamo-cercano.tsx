"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/shared/ui/button";
import { buscarReclamoCercano, type ReclamoCercanoParaAvisar } from "../actions";
import { direccionDelDetalle, textoDelAvisoCercano } from "../rules";

// Cuánto se espera después de mover el pin para buscar: así no se consulta en cada paso de las flechas.
const ESPERA_AL_MOVER_MS = 400;

/**
 * Aviso de reclamo cercano (M9, docs/wireframes 4c), para el paso 3 del nuevo reclamo: si ya hay
 * un reclamo de la misma categoría a 30 m o menos del pin, lo avisa para que el vecino adhiera en
 * lugar de duplicarlo. "Ver y adherir" abre el detalle del reclamo (M5), con el botón "Yo también";
 * "Es otro, continuar" sigue con el reclamo nuevo.
 *
 * Busca de nuevo cada vez que se mueve el pin. Mientras busca, no muestra el aviso de la ubicación
 * anterior. Si la búsqueda falla, no muestra nada: el aviso es una ayuda, y el vecino puede seguir.
 */
export function AvisoReclamoCercano({
  ubicacion,
  categoria,
  alContinuar,
}: {
  ubicacion: { latitud: number; longitud: number };
  categoria: { id: number; nombre: string };
  alContinuar: () => void;
}) {
  const { latitud, longitud } = ubicacion;
  const clave = `${latitud},${longitud},${categoria.id}`;
  // La respuesta se guarda con la ubicación que la pidió: así, al mover el pin, el aviso anterior
  // desaparece enseguida, y una respuesta vieja que llega tarde no se muestra.
  const [encontrado, setEncontrado] = useState<{ clave: string; reclamo?: ReclamoCercanoParaAvisar }>();

  useEffect(() => {
    let vigente = true;
    const espera = setTimeout(() => {
      buscarReclamoCercano({ ubicacion: { latitud, longitud }, categoriaId: categoria.id }).then(
        (reclamo) => vigente && setEncontrado({ clave, reclamo }),
        () => vigente && setEncontrado({ clave }),
      );
    }, ESPERA_AL_MOVER_MS);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [clave, latitud, longitud, categoria.id]);

  const reclamo = encontrado?.clave === clave ? encontrado.reclamo : undefined;
  if (!reclamo) return null;

  return (
    <div role="alert" className="flex flex-col gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      <p>
        <span aria-hidden="true">⚠ </span>
        {textoDelAvisoCercano(categoria.nombre, reclamo.distancia)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href={direccionDelDetalle(reclamo.id)} className={buttonVariants({ size: "sm" })}>
          Ver y adherir
        </Link>
        <Button variant="outline" size="sm" onClick={alContinuar}>
          Es otro, continuar
        </Button>
      </div>
    </div>
  );
}
