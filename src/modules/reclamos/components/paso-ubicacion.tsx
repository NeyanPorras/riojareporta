"use client";

import { useEffect, useRef, useState } from "react";
import { AvisoReclamoCercano } from "@/modules/mapa/client";
import { Button } from "@/shared/ui/button";
import { Mapa } from "@/shared/ui/mapa";
import { estaEnLaCiudad, type PuntoDelMapa } from "@/shared/ui/punto-del-mapa";
import { escucharGps } from "../escuchar-gps";
import { mensajeSinUbicacion, mensajeUbicacionDelGps } from "../rules";
import type { UbicacionDelReclamo } from "../schema";

/** Deja de escuchar al GPS, si se lo estaba escuchando. */
function dejarDeEscuchar(escucha: { current: (() => void) | null }) {
  escucha.current?.();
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
 * GPS (`escucharGps`) y pone el pin en la mejor ubicación que recibe; si queda una aproximada, se lo
 * avisa al vecino (#229). El vecino lo puede arrastrar, correr con las flechas o tocar el mapa donde
 * está el problema. Si el GPS falla, no hay permiso o el vecino está fuera de la ciudad,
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

  const escucha = useRef<(() => void) | null>(null);

  function pedirGps() {
    if (!("geolocation" in navigator)) {
      // Fuera de la ejecución actual, igual que la respuesta del GPS.
      queueMicrotask(() => setEstado({ tipo: "aviso", mensaje: mensajeSinUbicacion() }));
      return;
    }
    dejarDeEscuchar(escucha);
    marcoAMano.current = false;
    escucha.current = escucharGps(navigator.geolocation, (lectura) => {
      if (marcoAMano.current) return dejarDeEscuchar(escucha);
      if (lectura.tipo === "ubicacion") {
        alCambiarActual.current({ latitud: lectura.latitud, longitud: lectura.longitud });
        setCentro([lectura.longitud, lectura.latitud]);
        setEstado({ tipo: "gps", precision: lectura.precision });
      } else if (lectura.tipo === "fuera-de-la-ciudad") {
        // No se pone el pin: el vecino lo marca en el mapa, que no sale de la ciudad.
        setEstado({ tipo: "aviso", mensaje: GPS_FUERA_DE_LA_CIUDAD });
      } else {
        setEstado({ tipo: "aviso", mensaje: mensajeSinUbicacion(lectura.codigo) });
      }
    });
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
