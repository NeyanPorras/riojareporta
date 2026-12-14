"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AvisoReclamoCercano } from "@/modules/mapa/client";
import { Button } from "@/shared/ui/button";
import { Mapa } from "@/shared/ui/mapa";
import { estaEnLaCiudad, type PuntoDelMapa } from "@/shared/ui/punto-del-mapa";
import { mensajeSinUbicacion, mensajeUbicacionDelGps, PRECISION_SUFICIENTE } from "../rules";
import type { UbicacionDelReclamo } from "../schema";

// Se escucha al GPS hasta tener una ubicación precisa o hasta que pasa este tiempo. No se usan las
// ubicaciones que el celular ya tenía: suelen ser aproximadas, del wifi o de las antenas (#229).
const ESPERA_GPS = 15_000;
const OPCIONES_GPS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0 };

/** El pedido de ubicación en curso: el seguimiento del GPS y el plazo para dejar de esperarlo. */
type Escucha = { id: number; plazo: ReturnType<typeof setTimeout> };

function dejarDeEscuchar(escucha: RefObject<Escucha | null>) {
  if (!escucha.current) return;
  navigator.geolocation.clearWatch(escucha.current.id);
  clearTimeout(escucha.current.plazo);
  escucha.current = null;
}

// Solo se aceptan reclamos dentro de la ciudad (#151).
const GPS_FUERA_DE_LA_CIUDAD = "Tu ubicación está fuera de la ciudad de La Rioja. Tocá el mapa donde está el problema.";
const PIN_FUERA_DE_LA_CIUDAD = "Ese lugar está fuera de la ciudad de La Rioja. Marcá un lugar dentro de la ciudad.";

type Estado =
  | { tipo: "buscando" }
  | { tipo: "gps"; precision: number }
  | { tipo: "en-el-mapa" }
  | { tipo: "aviso"; mensaje: string };

/**
 * Paso 3 del nuevo reclamo (R7, docs/wireframes 4c): la ubicación del problema. Al entrar escucha al
 * GPS y pone el pin en la mejor ubicación que recibe, hasta que una es precisa (`PRECISION_SUFICIENTE`)
 * o pasan 15 segundos; si queda una aproximada, se lo avisa al vecino (#229). El vecino lo puede arrastrar, correr con las flechas o tocar
 * el mapa donde está el problema. Si el GPS falla, no hay permiso o el vecino está fuera de la ciudad,
 * la marca a mano tocando el mapa, que no deja salir de la ciudad (#151).
 * La ubicación queda en el borrador con cada cambio, así no se pierde al volver a un paso anterior.
 * Si ya hay un reclamo de la misma categoría cerca, lo avisa (M9) para que el vecino adhiera.
 */
export function PasoUbicacion({
  ubicacion,
  categoria,
  alCambiar,
  alSeguir,
}: {
  ubicacion?: UbicacionDelReclamo;
  /** La categoría elegida en el paso 1, para buscar reclamos cercanos de la misma. */
  categoria?: { id: number; nombre: string };
  alCambiar: (ubicacion: UbicacionDelReclamo) => void;
  alSeguir: () => void;
}) {
  // Si el vecino vuelve a este paso con una ubicación, no se le vuelve a pedir el GPS.
  const [estado, setEstado] = useState<Estado>(() => (ubicacion ? { tipo: "en-el-mapa" } : { tipo: "buscando" }));
  const [centro, setCentro] = useState<PuntoDelMapa | undefined>(() =>
    ubicacion ? [ubicacion.longitud, ubicacion.latitud] : undefined,
  );
  // Si el vecino ya tocó el mapa mientras esperaba, el GPS no le mueve el pin.
  const marcoAMano = useRef(false);
  const alCambiarActual = useRef(alCambiar);
  useEffect(() => {
    alCambiarActual.current = alCambiar;
  });

  const escucha = useRef<Escucha | null>(null);

  function pedirGps() {
    if (!("geolocation" in navigator)) {
      // Fuera de la ejecución actual, igual que la respuesta del GPS.
      queueMicrotask(() => setEstado({ tipo: "aviso", mensaje: mensajeSinUbicacion() }));
      return;
    }
    dejarDeEscuchar(escucha);
    marcoAMano.current = false;
    // La precisión, en metros, de la mejor ubicación que ya se puso en el mapa.
    let mejor: number | undefined;
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (marcoAMano.current) return dejarDeEscuchar(escucha);
        // Fuera de la ciudad no se pone el pin: el vecino lo marca en el mapa, que no sale de la ciudad.
        if (!estaEnLaCiudad([coords.longitude, coords.latitude])) {
          if (mejor === undefined) {
            dejarDeEscuchar(escucha);
            setEstado({ tipo: "aviso", mensaje: GPS_FUERA_DE_LA_CIUDAD });
          }
          return;
        }
        if (mejor !== undefined && coords.accuracy >= mejor) return;
        mejor = coords.accuracy;
        alCambiarActual.current({ latitud: coords.latitude, longitud: coords.longitude });
        setCentro([coords.longitude, coords.latitude]);
        setEstado({ tipo: "gps", precision: coords.accuracy });
        if (coords.accuracy <= PRECISION_SUFICIENTE) dejarDeEscuchar(escucha);
      },
      (error) => {
        // Si ya hay una ubicación en el mapa, queda esa.
        if (marcoAMano.current || mejor !== undefined) return;
        dejarDeEscuchar(escucha);
        setEstado({ tipo: "aviso", mensaje: mensajeSinUbicacion(error.code) });
      },
      OPCIONES_GPS,
    );
    const plazo = setTimeout(() => {
      dejarDeEscuchar(escucha);
      if (mejor === undefined && !marcoAMano.current) {
        setEstado({ tipo: "aviso", mensaje: mensajeSinUbicacion(GeolocationPositionError.TIMEOUT) });
      }
    }, ESPERA_GPS);
    escucha.current = { id, plazo };
  }

  // Al entrar al paso sin ubicación, se pide el GPS una sola vez.
  const pidioAlEntrar = useRef(false);
  useEffect(() => {
    if (pidioAlEntrar.current || ubicacion) return;
    pidioAlEntrar.current = true;
    pedirGps();
  });
  // Al salir del paso se deja de escuchar al GPS. En desarrollo, React desmonta y vuelve a montar el
  // componente: al volver, el efecto de arriba lo pide de nuevo.
  useEffect(
    () => () => {
      dejarDeEscuchar(escucha);
      pidioAlEntrar.current = false;
    },
    [],
  );

  function moverPin([longitud, latitud]: PuntoDelMapa) {
    marcoAMano.current = true;
    dejarDeEscuchar(escucha);
    // El mapa no deja ver afuera de la ciudad, pero con las flechas el pin podría pasar el borde:
    // se queda en el último lugar válido.
    if (!estaEnLaCiudad([longitud, latitud])) {
      setEstado({ tipo: "aviso", mensaje: PIN_FUERA_DE_LA_CIUDAD });
      return;
    }
    alCambiar({ latitud, longitud });
    setEstado({ tipo: "en-el-mapa" });
  }

  return (
    <section className="flex flex-1 flex-col gap-3">
      <h2 className="font-semibold">Ubicación</h2>
      <Mapa
        className="h-72 overflow-hidden rounded-lg border"
        etiqueta="Mapa para marcar dónde está el problema. Tocá el mapa para poner el pin."
        centro={centro}
        soloLaCiudad
        pinAjustable={{
          posicion: ubicacion ? [ubicacion.longitud, ubicacion.latitud] : null,
          etiqueta: "Ubicación del problema. Movela con las flechas del teclado.",
          alMover: moverPin,
        }}
      />
      <p role="status" className="text-sm text-muted-foreground">
        {estado.tipo === "buscando" && "Buscando tu ubicación…"}
        {estado.tipo === "gps" && mensajeUbicacionDelGps(estado.precision)}
        {estado.tipo === "en-el-mapa" && "Ubicación marcada en el mapa. Podés moverla si hace falta."}
        {estado.tipo === "aviso" && estado.mensaje}
      </p>
      <Button
        variant="outline"
        className="h-11 w-full"
        disabled={estado.tipo === "buscando"}
        onClick={() => {
          setEstado({ tipo: "buscando" });
          pedirGps();
        }}
      >
        Usar mi ubicación
      </Button>
      {ubicacion && categoria && <AvisoReclamoCercano ubicacion={ubicacion} categoria={categoria} alContinuar={alSeguir} />}
      <div className="flex-1" />
      <Button className="h-12 w-full text-base" disabled={!ubicacion} onClick={alSeguir}>
        Siguiente
      </Button>
    </section>
  );
}
