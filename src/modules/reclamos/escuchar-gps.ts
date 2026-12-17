import { estaEnLaCiudad } from "@/shared/ui/punto-del-mapa";
import { PRECISION_SUFICIENTE } from "./rules";

// No se usan las ubicaciones que el celular ya tenía: suelen ser aproximadas, del wifi o de las
// antenas (#229). Este tiempo se usa dos veces:
// - como `timeout` del navegador: si no llega ninguna ubicación, avisa con TIMEOUT. La especificación
//   de Geolocation no cuenta el tiempo que el vecino tarda en dar permiso;
// - desde la primera ubicación aproximada, como plazo para esperar una más precisa.
export const ESPERA_GPS = 15_000;
const OPCIONES_GPS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: ESPERA_GPS };

/** Lo que el GPS le informa al paso 3 del nuevo reclamo. */
export type LecturaDelGps =
  | { tipo: "ubicacion"; latitud: number; longitud: number; precision: number }
  | { tipo: "fuera-de-la-ciudad" }
  | { tipo: "error"; codigo: number };

/**
 * Escucha al GPS y avisa cada ubicación dentro de la ciudad más precisa que la anterior, hasta que
 * una es precisa (`PRECISION_SUFICIENTE`) o pasa `ESPERA_GPS` desde la primera. Una ubicación de
 * afuera solo se informa si es precisa o si al terminar la espera no llegó ninguna de adentro: una
 * aproximada del wifi cerca del borde puede caer afuera aunque el vecino esté en la ciudad.
 * Devuelve la función que deja de escuchar.
 */
export function escucharGps(
  geolocalizacion: Geolocation,
  alLeer: (lectura: LecturaDelGps) => void,
): () => void {
  // La precisión, en metros, de la mejor ubicación dentro de la ciudad que ya se informó.
  let mejor: number | undefined;
  let llegoUnaDeAfuera = false;
  let plazo: ReturnType<typeof setTimeout> | undefined;
  let escuchando = true;
  let id: number | undefined = undefined;

  const dejarDeEscuchar = () => {
    if (!escuchando) return;
    escuchando = false;
    if (id !== undefined) geolocalizacion.clearWatch(id);
    clearTimeout(plazo);
  };
  const terminarSinUbicacion = (lectura: LecturaDelGps) => {
    dejarDeEscuchar();
    alLeer(llegoUnaDeAfuera ? { tipo: "fuera-de-la-ciudad" } : lectura);
  };
  // El plazo arranca con la primera ubicación, nunca mientras el cartel de permiso está abierto.
  const empezarPlazo = () => {
    plazo ??= setTimeout(() => {
      if (mejor === undefined) terminarSinUbicacion({ tipo: "fuera-de-la-ciudad" });
      else dejarDeEscuchar();
    }, ESPERA_GPS);
  };

  id = geolocalizacion.watchPosition(
    ({ coords }) => {
      if (!escuchando) return;
      const precisa = coords.accuracy <= PRECISION_SUFICIENTE;
      if (!estaEnLaCiudad([coords.longitude, coords.latitude])) {
        if (mejor !== undefined) return;
        llegoUnaDeAfuera = true;
        if (precisa) terminarSinUbicacion({ tipo: "fuera-de-la-ciudad" });
        else empezarPlazo();
        return;
      }
      if (mejor !== undefined && coords.accuracy >= mejor) return;
      mejor = coords.accuracy;
      alLeer({ tipo: "ubicacion", latitud: coords.latitude, longitud: coords.longitude, precision: coords.accuracy });
      if (precisa) dejarDeEscuchar();
      else empezarPlazo();
    },
    (error) => {
      // Si ya hay una ubicación en el mapa, queda esa.
      if (!escuchando || mejor !== undefined) return;
      terminarSinUbicacion({ tipo: "error", codigo: error.code });
    },
    OPCIONES_GPS,
  );
  // Si terminó antes de conocer el id, todavía hay que cortar el seguimiento.
  if (!escuchando) geolocalizacion.clearWatch(id);
  return dejarDeEscuchar;
}
