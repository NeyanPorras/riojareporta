"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AVISO_SIN_MAPA,
  CENTRO_LA_RIOJA,
  ESTILO_MAPA,
  ETIQUETA_DEL_MAPA,
  LIMITES_LA_RIOJA,
  TEXTOS_DEL_MAPA,
  ZOOM_INICIAL,
} from "./mapa-config";
import { desplazarPunto, direccionDeLaTecla, type Direccion, type PuntoDelMapa } from "./punto-del-mapa";
import { cn } from "./utils";

/** Metros que se corre el pin ajustable con cada flecha del teclado. */
const METROS_POR_FLECHA = 5;

/** Un pin del mapa: al tocarlo, lleva a `href`. Sin `href`, solo marca el lugar. */
export type MarcadorDelMapa = {
  id: string | number;
  /** MapLibre pide [longitud, latitud]. */
  posicion: [longitud: number, latitud: number];
  /** Lo que lee un lector de pantalla y lo que aparece al pasar el mouse. */
  etiqueta: string;
  /**
   * Adónde lleva el pin. Se omite cuando no tiene adónde llevar, como en la gestión de un reclamo
   * (G6), donde el pin es el del reclamo que ya se está viendo.
   */
  href?: string;
  /** Color del pin, por ejemplo el de su estado (`COLOR_DEL_ESTADO`). Si no se pasa, el principal. */
  color?: string;
};

/**
 * Un pin que el usuario ubica: lo arrastra, lo corre con las flechas del teclado o toca el mapa
 * donde lo quiere. El mapa no lo mueve solo: avisa con `alMover` y espera la nueva `posicion`.
 */
export type PinAjustable = {
  /** Dónde está el pin, o `null` si todavía no se eligió un lugar. */
  posicion: PuntoDelMapa | null;
  /** Lo que lee un lector de pantalla al llegar al pin. */
  etiqueta: string;
  alMover: (posicion: PuntoDelMapa) => void;
};

type MapaProps = {
  className?: string;
  marcadores?: readonly MarcadorDelMapa[];
  pinAjustable?: PinAjustable;
  /** Punto al que se lleva la vista cada vez que cambia, por ejemplo al llegar la ubicación del GPS. */
  centro?: PuntoDelMapa;
  /** Nombre del mapa para un lector de pantalla. Si no se pasa, `ETIQUETA_DEL_MAPA`. */
  etiqueta?: string;
  /** Si es `true`, la vista no sale de `LIMITES_LA_RIOJA` (#151): ni arrastrando ni alejándose. */
  soloLaCiudad?: boolean;
  /**
   * Clases para mover el aviso de "No se pudo cargar el mapa", por ejemplo `bottom-28` para dejar
   * libre un botón que la pantalla pone sobre la parte de abajo del mapa.
   */
  claseDelAviso?: string;
  /**
   * Se llama con la instancia de MapLibre apenas se crea el mapa, para que la pantalla le agregue lo
   * que las props no cubren: pines propios o controles (#107). También recibe el módulo ya cargado,
   * para usar `Marker`, `NavigationControl` o `Popup` sin volver a importar MapLibre. Las capas van
   * dentro de `mapa.once("load", …)`: ver el comentario de abajo.
   */
  alCargar?: (mapa: import("maplibre-gl").Map, maplibre: typeof import("maplibre-gl")) => void;
};

// Mapa base de la aplicación, centrado en la ciudad de La Rioja.
// Las pantallas que lo usan (M3, R7, G6) le pasan sus pines con `marcadores` y `pinAjustable`.
// Para lo demás (otros pines, controles, capas) reciben la instancia de MapLibre con `alCargar`:
//
//   <Mapa alCargar={(mapa, { Marker, NavigationControl }) => {
//     mapa.addControl(new NavigationControl());
//     new Marker().setLngLat([-66.85, -29.41]).addTo(mapa);
//     mapa.once("load", () => {
//       mapa.addSource("zonas", { type: "geojson", data: zonas });
//       mapa.addLayer({ id: "zonas", type: "fill", source: "zonas" });
//     });
//   }} />
//
// `alCargar` se llama apenas se crea el mapa, cuando el estilo todavía no cargó. Pines y controles
// se pueden agregar en ese momento, pero `addSource` y `addLayer` fallan ("Style is not done
// loading."): por eso las capas esperan el evento `load`. Si OpenFreeMap no responde, ese evento no
// llega y las capas no se agregan; los pines y controles sí aparecen.
//
// Se llama una vez por cada mapa que se crea: al cargar y cuando `soloLaCiudad` cambia, porque
// entonces se crea otro. Si la pantalla pasa otra función al dibujarse de nuevo, no se vuelve a
// llamar. Lo que se agrega se borra junto con el mapa al salir de la pantalla, así que no hace
// falta sacarlo a mano. No se llama si la pantalla se cierra antes de que cargue MapLibre.
// Constante para que el valor por defecto sea siempre el mismo arreglo y no vuelva a dibujar los pines.
const SIN_MARCADORES: readonly MarcadorDelMapa[] = [];

export function Mapa({
  className,
  marcadores = SIN_MARCADORES,
  pinAjustable,
  centro,
  etiqueta = ETIQUETA_DEL_MAPA,
  soloLaCiudad = false,
  claseDelAviso,
  alCargar,
}: MapaProps) {
  const contenedor = useRef<HTMLDivElement>(null);
  const router = useRouter();
  // MapLibre se carga recién en el navegador, así que los pines esperan a que el mapa exista.
  const [mapa, setMapa] = useState<{ instancia: import("maplibre-gl").Map; Marker: typeof import("maplibre-gl").Marker }>();
  // OpenFreeMap no garantiza el servicio (docs/arquitectura.md): si no responde, el mapa queda en
  // blanco. Se avisa, y los pines se siguen dibujando encima.
  const [sinMapa, setSinMapa] = useState(false);

  // El mapa se crea una sola vez: `alCargar` se lee de esta referencia para usar siempre la última
  // función que pasó la pantalla, sin volver a crearlo cuando cambia.
  const avisarCarga = useRef(alCargar);
  useEffect(() => {
    avisarCarga.current = alCargar;
  });

  useEffect(() => {
    let instancia: import("maplibre-gl").Map | undefined;
    let desmontado = false;

    // MapLibre necesita el navegador (WebGL), así que se carga recién en el cliente.
    import("maplibre-gl").then((maplibre) => {
      const { Map, Marker, setWorkerUrl } = maplibre;
      if (desmontado || !contenedor.current) return;
      // Desde la versión 6, el worker que procesa las teselas es un archivo aparte.
      // Con este patrón Turbopack lo publica y le pasa a MapLibre su dirección.
      setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      instancia = new Map({
        container: contenedor.current,
        style: ESTILO_MAPA,
        center: CENTRO_LA_RIOJA,
        zoom: ZOOM_INICIAL,
        locale: TEXTOS_DEL_MAPA,
        maxBounds: soloLaCiudad
          ? [
              [LIMITES_LA_RIOJA.oeste, LIMITES_LA_RIOJA.sur],
              [LIMITES_LA_RIOJA.este, LIMITES_LA_RIOJA.norte],
            ]
          : undefined,
      });
      // MapLibre avisa con `error` tanto si no pudo cargar el estilo (el mapa queda en blanco) como si
      // falló una tesela suelta. Solo lo primero deja al mapa sin cargar: lo segundo no se avisa.
      // `isStyleLoaded()` no sirve para distinguirlos: da `false` mientras haya teselas cargándose.
      let conEstilo = false;
      instancia.once("style.load", () => {
        conEstilo = true;
      });
      instancia.on("error", () => {
        if (!conEstilo) setSinMapa(true);
      });
      setMapa({ instancia, Marker });
      avisarCarga.current?.(instancia, maplibre);
    }).catch((error) => {
      // Sin MapLibre el mapa queda vacío: se registra para poder diagnosticarlo.
      // Los errores del estilo (por ejemplo, si OpenFreeMap no responde) MapLibre ya los muestra en la consola.
      console.error("No se pudo cargar MapLibre:", error);
      if (!desmontado) setSinMapa(true);
    });

    // Libera WebGL, los listeners y los workers al salir de la pantalla.
    return () => {
      desmontado = true;
      instancia?.remove();
    };
  }, [soloLaCiudad]);

  useEffect(() => {
    if (!mapa) return;
    const pines = marcadores.map((marcador) => {
      const elemento = crearPin(marcador, (href) => router.push(href));
      // `anchor: "bottom"`: la punta del pin queda sobre el lugar, no su centro.
      return new mapa.Marker({ element: elemento, anchor: "bottom" }).setLngLat(marcador.posicion).addTo(mapa.instancia);
    });
    return () => pines.forEach((pin) => pin.remove());
  }, [mapa, marcadores, router]);

  // El pin ajustable se crea una sola vez; los datos que cambian se leen de esta referencia.
  const ajustable = useRef(pinAjustable);
  useEffect(() => {
    ajustable.current = pinAjustable;
  });
  const conPinAjustable = pinAjustable !== undefined;
  // Se comparan los números y no el arreglo, que puede ser otro aunque tenga los mismos valores.
  const [longitudDelPin, latitudDelPin] = pinAjustable?.posicion ?? [];
  const [longitudDelCentro, latitudDelCentro] = centro ?? [];
  const etiquetaDelPin = pinAjustable?.etiqueta;
  const [pin, setPin] = useState<import("maplibre-gl").Marker>();

  // Crea el pin ajustable y escucha los toques en el mapa.
  useEffect(() => {
    if (!mapa || !conPinAjustable) return;
    const elemento = crearPinAjustable((direccion) => {
      const actual = ajustable.current?.posicion;
      if (actual) ajustable.current?.alMover(desplazarPunto(actual, direccion, METROS_POR_FLECHA));
    });
    const nuevo = new mapa.Marker({ element: elemento, anchor: "bottom", draggable: true });
    nuevo.on("dragend", () => {
      const { lng, lat } = nuevo.getLngLat();
      ajustable.current?.alMover([lng, lat]);
    });
    const alTocar = (evento: import("maplibre-gl").MapMouseEvent) =>
      ajustable.current?.alMover([evento.lngLat.lng, evento.lngLat.lat]);
    mapa.instancia.on("click", alTocar);
    setPin(nuevo);
    return () => {
      mapa.instancia.off("click", alTocar);
      nuevo.remove();
      setPin(undefined);
    };
  }, [mapa, conPinAjustable]);

  // Lleva el pin a su posición, o lo saca si todavía no tiene una.
  useEffect(() => {
    if (!mapa || !pin) return;
    if (longitudDelPin !== undefined && latitudDelPin !== undefined) {
      pin.setLngLat([longitudDelPin, latitudDelPin]);
      // Se agrega solo si todavía no está: `addTo` lo saca de la página y lo vuelve a poner, y el
      // navegador le quita el foco, así que con el teclado se podría correr una sola vez.
      if (!pin.getElement().isConnected) pin.addTo(mapa.instancia);
    } else {
      pin.remove();
    }
  }, [mapa, pin, longitudDelPin, latitudDelPin]);

  useEffect(() => {
    pin?.getElement().setAttribute("aria-label", etiquetaDelPin ?? "");
  }, [pin, etiquetaDelPin]);

  useEffect(() => {
    if (!mapa || longitudDelCentro === undefined || latitudDelCentro === undefined) return;
    mapa.instancia.easeTo({
      center: [longitudDelCentro, latitudDelCentro],
      zoom: Math.max(mapa.instancia.getZoom(), ZOOM_CERCA),
    });
  }, [mapa, longitudDelCentro, latitudDelCentro]);

  return (
    // El mapa ocupa todo el alto con flex: MapLibre le pone `position: relative` a su contenedor
    // (`.maplibregl-map`), así que `absolute inset-0` no le daría alto.
    <div role="region" aria-label={etiqueta} className={cn("relative flex h-96 w-full flex-col", className)}>
      <div ref={contenedor} className="min-h-0 flex-1" />
      {sinMapa && (
        // Abajo, justo sobre el botón de la atribución de MapLibre: el mapa se centra en lo que muestra
        // (en G6, el reclamo), así que el medio es donde están los pines, y con el mapa en blanco son lo
        // único que queda. Arriba van los avisos de cada pantalla, como el de M4 cuando no hay reclamos.
        // No recibe toques: si algo queda debajo, se sigue pudiendo tocar.
        <p
          role="alert"
          className={cn(
            "pointer-events-none absolute inset-x-4 bottom-9 z-10 mx-auto max-w-sm rounded-lg bg-background/95 p-3 text-center text-sm shadow",
            claseDelAviso,
          )}
        >
          {AVISO_SIN_MAPA}
        </p>
      )}
    </div>
  );
}

/** Zoom al que se acerca el mapa cuando se centra en un punto: se ven las calles. */
const ZOOM_CERCA = 16;

// El pin ajustable se puede enfocar con Tab y correr con las flechas, para quien no puede arrastrarlo.
function crearPinAjustable(alCorrer: (direccion: Direccion) => void): HTMLDivElement {
  const elemento = document.createElement("div");
  elemento.tabIndex = 0;
  elemento.setAttribute("role", "button");
  elemento.setAttribute("aria-roledescription", "pin");
  elemento.className =
    "block cursor-grab rounded-full text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing";
  elemento.innerHTML = ICONO_PIN;
  elemento.addEventListener("keydown", (evento) => {
    const direccion = direccionDeLaTecla(evento.key);
    if (!direccion) return;
    // Que la flecha mueva el pin y no la página ni el mapa.
    evento.preventDefault();
    evento.stopPropagation();
    alCorrer(direccion);
  });
  // Un toque en el pin no cuenta como un toque en el mapa.
  elemento.addEventListener("click", (evento) => evento.stopPropagation());
  return elemento;
}

// Cada pin con `href` es un enlace: se puede tocar, recorrer con Tab y abrir con Enter, y un lector
// de pantalla lee su etiqueta. Sin `href` es una imagen con la misma etiqueta: se ve y se lee, pero
// no se toca ni se llega con Tab. MapLibre deja la accesibilidad de los elementos propios a la app.
function crearPin(marcador: MarcadorDelMapa, navegar: (href: string) => void): HTMLElement {
  const { href } = marcador;
  if (href === undefined) {
    const imagen = document.createElement("div");
    imagen.setAttribute("role", "img");
    imagen.setAttribute("aria-label", marcador.etiqueta);
    imagen.title = marcador.etiqueta;
    imagen.className = "block text-primary";
    if (marcador.color) imagen.style.color = marcador.color;
    imagen.innerHTML = ICONO_PIN;
    return imagen;
  }

  const enlace = document.createElement("a");
  enlace.href = href;
  enlace.setAttribute("aria-label", marcador.etiqueta);
  enlace.title = marcador.etiqueta;
  enlace.className =
    "block cursor-pointer rounded-full text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  if (marcador.color) enlace.style.color = marcador.color;
  enlace.innerHTML = ICONO_PIN;
  enlace.addEventListener("click", (evento) => {
    // Con Ctrl, Cmd, Shift o el botón del medio, el navegador lo abre en otra pestaña, como cualquier enlace.
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey || evento.button !== 0) return;
    // Si no, se navega dentro de la app, sin recargar la página.
    evento.preventDefault();
    navegar(href);
  });
  return enlace;
}

// Ícono "map-pin" de Lucide (el que usa shadcn/ui), relleno para que se vea sobre el mapa.
const ICONO_PIN =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="currentColor" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" fill="white"/></svg>';
