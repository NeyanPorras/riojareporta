"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { CENTRO_LA_RIOJA, ESTILO_MAPA, ZOOM_INICIAL } from "./mapa-config";
import { cn } from "./utils";

type MapaProps = {
  className?: string;
};

// Mapa base de la aplicación, centrado en la ciudad de La Rioja.
// Las pantallas que lo usan (M3, R7, G6) le agregan sus pines y controles.
export function Mapa({ className }: MapaProps) {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mapa: import("maplibre-gl").Map | undefined;
    let desmontado = false;

    // MapLibre necesita el navegador (WebGL), así que se carga recién en el cliente.
    import("maplibre-gl").then(({ Map, setWorkerUrl }) => {
      if (desmontado || !contenedor.current) return;
      // Desde la versión 6, el worker que procesa las teselas es un archivo aparte.
      // Con este patrón Turbopack lo publica y le pasa a MapLibre su dirección.
      setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      mapa = new Map({
        container: contenedor.current,
        style: ESTILO_MAPA,
        center: CENTRO_LA_RIOJA,
        zoom: ZOOM_INICIAL,
      });
    }).catch((error) => {
      // Sin MapLibre el mapa queda vacío: se registra para poder diagnosticarlo.
      // Los errores del estilo (por ejemplo, si OpenFreeMap no responde) MapLibre ya los muestra en la consola.
      console.error("No se pudo cargar MapLibre:", error);
    });

    // Libera WebGL, los listeners y los workers al salir de la pantalla.
    return () => {
      desmontado = true;
      mapa?.remove();
    };
  }, []);

  return <div ref={contenedor} className={cn("h-96 w-full", className)} />;
}
