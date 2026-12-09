"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CENTRO_LA_RIOJA, ESTILO_MAPA, ZOOM_INICIAL } from "./mapa-config";
import { cn } from "./utils";

/** Un pin del mapa: al tocarlo, lleva a `href`. */
export type MarcadorDelMapa = {
  id: string | number;
  /** MapLibre pide [longitud, latitud]. */
  posicion: [longitud: number, latitud: number];
  /** Lo que lee un lector de pantalla y lo que aparece al pasar el mouse. */
  etiqueta: string;
  href: string;
};

type MapaProps = {
  className?: string;
  marcadores?: readonly MarcadorDelMapa[];
};

// Mapa base de la aplicación, centrado en la ciudad de La Rioja.
// Las pantallas que lo usan (M3, R7, G6) le pasan sus pines y le agregan sus controles.
// Constante para que el valor por defecto sea siempre el mismo arreglo y no vuelva a dibujar los pines.
const SIN_MARCADORES: readonly MarcadorDelMapa[] = [];

export function Mapa({ className, marcadores = SIN_MARCADORES }: MapaProps) {
  const contenedor = useRef<HTMLDivElement>(null);
  const router = useRouter();
  // MapLibre se carga recién en el navegador, así que los pines esperan a que el mapa exista.
  const [mapa, setMapa] = useState<{ instancia: import("maplibre-gl").Map; Marker: typeof import("maplibre-gl").Marker }>();

  useEffect(() => {
    let instancia: import("maplibre-gl").Map | undefined;
    let desmontado = false;

    // MapLibre necesita el navegador (WebGL), así que se carga recién en el cliente.
    import("maplibre-gl").then(({ Map, Marker, setWorkerUrl }) => {
      if (desmontado || !contenedor.current) return;
      // Desde la versión 6, el worker que procesa las teselas es un archivo aparte.
      // Con este patrón Turbopack lo publica y le pasa a MapLibre su dirección.
      setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      instancia = new Map({
        container: contenedor.current,
        style: ESTILO_MAPA,
        center: CENTRO_LA_RIOJA,
        zoom: ZOOM_INICIAL,
      });
      setMapa({ instancia, Marker });
    }).catch((error) => {
      // Sin MapLibre el mapa queda vacío: se registra para poder diagnosticarlo.
      // Los errores del estilo (por ejemplo, si OpenFreeMap no responde) MapLibre ya los muestra en la consola.
      console.error("No se pudo cargar MapLibre:", error);
    });

    // Libera WebGL, los listeners y los workers al salir de la pantalla.
    return () => {
      desmontado = true;
      instancia?.remove();
    };
  }, []);

  useEffect(() => {
    if (!mapa) return;
    const pines = marcadores.map((marcador) => {
      const elemento = crearPin(marcador, (href) => router.push(href));
      // `anchor: "bottom"`: la punta del pin queda sobre el lugar, no su centro.
      return new mapa.Marker({ element: elemento, anchor: "bottom" }).setLngLat(marcador.posicion).addTo(mapa.instancia);
    });
    return () => pines.forEach((pin) => pin.remove());
  }, [mapa, marcadores, router]);

  return <div ref={contenedor} className={cn("h-96 w-full", className)} />;
}

// Cada pin es un enlace: se puede tocar, recorrer con Tab y abrir con Enter, y un lector de
// pantalla lee su etiqueta. MapLibre deja la accesibilidad de los elementos propios a la app.
function crearPin(marcador: MarcadorDelMapa, navegar: (href: string) => void): HTMLAnchorElement {
  const enlace = document.createElement("a");
  enlace.href = marcador.href;
  enlace.setAttribute("aria-label", marcador.etiqueta);
  enlace.title = marcador.etiqueta;
  enlace.className =
    "block cursor-pointer rounded-full text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  enlace.innerHTML = ICONO_PIN;
  enlace.addEventListener("click", (evento) => {
    // Con Ctrl, Cmd, Shift o el botón del medio, el navegador lo abre en otra pestaña, como cualquier enlace.
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey || evento.button !== 0) return;
    // Si no, se navega dentro de la app, sin recargar la página.
    evento.preventDefault();
    navegar(marcador.href);
  });
  return enlace;
}

// Ícono "map-pin" de Lucide (el que usa shadcn/ui), relleno para que se vea sobre el mapa.
const ICONO_PIN =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="currentColor" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" fill="white"/></svg>';
