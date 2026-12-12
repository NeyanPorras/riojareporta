// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Mapa } from "./mapa";

// MapLibre necesita WebGL, que jsdom no tiene: se reemplaza por una versión mínima que anota qué
// se le pide. Solo se simula lo que usa `Mapa` y lo que una pantalla haría en `alCargar`.
const maplibre = vi.hoisted(() => {
  class MapaFalso {
    remove = vi.fn();
    on = vi.fn();
    once = vi.fn();
    off = vi.fn();
    getZoom = () => 13;
    easeTo = vi.fn();
    constructor(public opciones: unknown) {
      creados.push(this);
    }
  }
  class MarcadorFalso {
    posicion: unknown;
    mapa: unknown;
    setLngLat(posicion: unknown) {
      this.posicion = posicion;
      return this;
    }
    addTo(mapa: unknown) {
      this.mapa = mapa;
      return this;
    }
    remove() {}
    getElement() {
      return document.createElement("div");
    }
    on() {}
  }
  const creados: MapaFalso[] = [];
  return { Map: MapaFalso, Marker: MarcadorFalso, setWorkerUrl: () => {}, creados };
});

vi.mock("maplibre-gl", () => maplibre);
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// Deja que termine el `import("maplibre-gl")` del componente y se ejecuten sus efectos.
async function esperarAlMapa() {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

beforeEach(() => {
  maplibre.creados.length = 0;
});

afterEach(cleanup);

describe("Mapa: alCargar (#107)", () => {
  it("le pasa a la pantalla la instancia de MapLibre y el módulo cargado", async () => {
    const alCargar = vi.fn();
    render(<Mapa alCargar={alCargar} />);
    await esperarAlMapa();

    expect(maplibre.creados).toHaveLength(1);
    expect(alCargar).toHaveBeenCalledTimes(1);
    expect(alCargar).toHaveBeenCalledWith(maplibre.creados[0], expect.objectContaining({ Marker: maplibre.Marker }));
  });

  it("una pantalla puede agregarle un pin con la instancia", async () => {
    let pin: unknown;
    render(
      <Mapa
        alCargar={(mapa, { Marker }) => {
          pin = new Marker().setLngLat([-66.85, -29.41]).addTo(mapa);
        }}
      />,
    );
    await esperarAlMapa();

    expect(pin).toBeInstanceOf(maplibre.Marker);
    expect(pin).toMatchObject({ posicion: [-66.85, -29.41], mapa: maplibre.creados[0] });
  });

  it("no vuelve a crear el mapa ni a avisar si la pantalla pasa otra función al dibujarse de nuevo", async () => {
    const primera = vi.fn();
    const segunda = vi.fn();
    const { rerender } = render(<Mapa alCargar={primera} />);
    await esperarAlMapa();
    rerender(<Mapa alCargar={segunda} />);
    await esperarAlMapa();

    expect(maplibre.creados).toHaveLength(1);
    expect(primera).toHaveBeenCalledTimes(1);
    expect(segunda).not.toHaveBeenCalled();
  });

  it("avisa con la función más reciente si cambió antes de que cargara MapLibre", async () => {
    const primera = vi.fn();
    const segunda = vi.fn();
    const { rerender } = render(<Mapa alCargar={primera} />);
    rerender(<Mapa alCargar={segunda} />);
    await esperarAlMapa();

    expect(primera).not.toHaveBeenCalled();
    expect(segunda).toHaveBeenCalledWith(maplibre.creados[0], expect.anything());
  });

  it("no avisa si la pantalla se cerró antes de que cargara MapLibre", async () => {
    const alCargar = vi.fn();
    const { unmount } = render(<Mapa alCargar={alCargar} />);
    unmount();
    await esperarAlMapa();

    expect(alCargar).not.toHaveBeenCalled();
    expect(maplibre.creados).toHaveLength(0);
  });

  it("vuelve a avisar con la instancia nueva si el mapa se crea de nuevo", async () => {
    const alCargar = vi.fn();
    const { rerender } = render(<Mapa alCargar={alCargar} />);
    await esperarAlMapa();
    // `soloLaCiudad` cambia las opciones con que se crea el mapa, así que se crea otra instancia.
    rerender(<Mapa alCargar={alCargar} soloLaCiudad />);
    await esperarAlMapa();

    expect(maplibre.creados).toHaveLength(2);
    expect(maplibre.creados[0].remove).toHaveBeenCalled();
    expect(alCargar).toHaveBeenLastCalledWith(maplibre.creados[1], expect.anything());
  });
});
