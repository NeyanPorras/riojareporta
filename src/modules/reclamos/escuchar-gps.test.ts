import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ESPERA_GPS, escucharGps, type LecturaDelGps } from "./escuchar-gps";

// Dentro de la ciudad (cerca de la plaza 25 de Mayo) y fuera de ella (Chilecito).
const EN_LA_CIUDAD = { latitude: -29.4131, longitude: -66.8558 };
const FUERA = { latitude: -29.1626, longitude: -67.4979 };
const TIMEOUT = 3;

/** Un GPS simulado: el test decide cuándo llega cada ubicación o error. */
function gpsSimulado() {
  let exito: PositionCallback | undefined;
  let error: PositionErrorCallback | null | undefined;
  const gps = {
    opciones: undefined as PositionOptions | undefined,
    escuchando: false,
    watchPosition: vi.fn((e: PositionCallback, f?: PositionErrorCallback | null, o?: PositionOptions) => {
      exito = e;
      error = f;
      gps.opciones = o;
      gps.escuchando = true;
      return 1;
    }),
    clearWatch: vi.fn(() => {
      gps.escuchando = false;
    }),
    getCurrentPosition: vi.fn(),
    /** El navegador entrega una ubicación; si ya se dejó de escuchar, no llega. */
    ubicar(lugar: { latitude: number; longitude: number }, accuracy: number) {
      if (gps.escuchando) exito?.({ coords: { ...lugar, accuracy } } as GeolocationPosition);
    },
    fallar(code: number) {
      if (gps.escuchando) error?.({ code } as GeolocationPositionError);
    },
  };
  return gps;
}

function escuchar(gps: ReturnType<typeof gpsSimulado>) {
  const lecturas: LecturaDelGps[] = [];
  const parar = escucharGps(gps as unknown as Geolocation, (l) => lecturas.push(l));
  return { lecturas, parar };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("escucharGps", () => {
  it("si el vecino tarda más de 15 segundos en dar permiso, igual pone el pin cuando llega la ubicación", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);

    // El cartel de permiso sigue abierto: el navegador todavía no entrega nada.
    vi.advanceTimersByTime(ESPERA_GPS + 5_000);
    expect(lecturas).toEqual([]);

    gps.ubicar(EN_LA_CIUDAD, 10);
    expect(lecturas).toEqual([{ tipo: "ubicacion", latitud: EN_LA_CIUDAD.latitude, longitud: EN_LA_CIUDAD.longitude, precision: 10 }]);
  });

  it("le pide al navegador que avise si no llega ninguna ubicación en 15 segundos, sin contar el permiso", () => {
    const gps = gpsSimulado();
    escuchar(gps);
    expect(gps.opciones).toEqual({ enableHighAccuracy: true, maximumAge: 0, timeout: ESPERA_GPS });
  });

  it("si el navegador avisa que no llegó ninguna ubicación, informa el error y deja de escuchar", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.fallar(TIMEOUT);
    expect(lecturas).toEqual([{ tipo: "error", codigo: TIMEOUT }]);
    expect(gps.escuchando).toBe(false);
  });

  it("con una ubicación aproximada espera una más precisa hasta 15 segundos después de la primera", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    vi.advanceTimersByTime(20_000); // permiso
    gps.ubicar(EN_LA_CIUDAD, 800);
    vi.advanceTimersByTime(ESPERA_GPS - 1);
    expect(gps.escuchando).toBe(true);
    gps.ubicar(EN_LA_CIUDAD, 2_000); // peor: no mueve el pin
    gps.ubicar(EN_LA_CIUDAD, 50);
    vi.advanceTimersByTime(1);
    expect(gps.escuchando).toBe(false);
    expect(lecturas.map((l) => (l.tipo === "ubicacion" ? l.precision : l.tipo))).toEqual([800, 50]);
  });

  it("deja de escuchar apenas llega una ubicación precisa", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.ubicar(EN_LA_CIUDAD, 30);
    expect(gps.escuchando).toBe(false);
    expect(lecturas).toHaveLength(1);
  });

  it("una primera ubicación aproximada fuera de la ciudad no corta la espera de una precisa dentro", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.ubicar(FUERA, 2_000);
    expect(lecturas).toEqual([]);
    gps.ubicar(EN_LA_CIUDAD, 15);
    expect(lecturas).toEqual([{ tipo: "ubicacion", latitud: EN_LA_CIUDAD.latitude, longitud: EN_LA_CIUDAD.longitude, precision: 15 }]);
  });

  it("si solo llegan ubicaciones aproximadas fuera de la ciudad, avisa que está afuera al terminar la espera", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.ubicar(FUERA, 2_000);
    vi.advanceTimersByTime(ESPERA_GPS);
    expect(lecturas).toEqual([{ tipo: "fuera-de-la-ciudad" }]);
    expect(gps.escuchando).toBe(false);
  });

  it("una ubicación precisa fuera de la ciudad avisa enseguida que está afuera", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.ubicar(FUERA, 10);
    expect(lecturas).toEqual([{ tipo: "fuera-de-la-ciudad" }]);
    expect(gps.escuchando).toBe(false);
  });

  it("después de una ubicación dentro de la ciudad, una de afuera no cambia nada", () => {
    const gps = gpsSimulado();
    const { lecturas } = escuchar(gps);
    gps.ubicar(EN_LA_CIUDAD, 500);
    gps.ubicar(FUERA, 5);
    expect(lecturas).toHaveLength(1);
  });

  it("la función que devuelve deja de escuchar al GPS y corta la espera", () => {
    const gps = gpsSimulado();
    const { lecturas, parar } = escuchar(gps);
    parar();
    expect(gps.escuchando).toBe(false);
    vi.advanceTimersByTime(ESPERA_GPS * 2);
    expect(lecturas).toEqual([]);
  });
});
