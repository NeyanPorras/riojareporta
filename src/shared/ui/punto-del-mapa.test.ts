import { describe, expect, it } from "vitest";
import { CENTRO_LA_RIOJA, LIMITES_LA_RIOJA } from "./mapa-config";
import { desplazarPunto, direccionDeLaTecla, estaEnLaCiudad, type PuntoDelMapa } from "./punto-del-mapa";

// Distancia en metros entre dos puntos cercanos (fórmula de Haversine), para comprobar los resultados.
function metrosEntre([lng1, lat1]: PuntoDelMapa, [lng2, lat2]: PuntoDelMapa): number {
  const radianes = (grados: number) => (grados * Math.PI) / 180;
  const a =
    Math.sin(radianes(lat2 - lat1) / 2) ** 2 +
    Math.cos(radianes(lat1)) * Math.cos(radianes(lat2)) * Math.sin(radianes(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

describe("desplazarPunto", () => {
  it.each(["norte", "sur", "este", "oeste"] as const)("en La Rioja, corre el punto 10 m hacia el %s", (direccion) => {
    const nuevo = desplazarPunto(CENTRO_LA_RIOJA, direccion, 10);

    expect(metrosEntre(CENTRO_LA_RIOJA, nuevo)).toBeCloseTo(10, 0);
  });

  it("al norte sube la latitud y al este sube la longitud", () => {
    const [longitud, latitud] = CENTRO_LA_RIOJA;

    expect(desplazarPunto(CENTRO_LA_RIOJA, "norte", 10)[1]).toBeGreaterThan(latitud);
    expect(desplazarPunto(CENTRO_LA_RIOJA, "sur", 10)[1]).toBeLessThan(latitud);
    expect(desplazarPunto(CENTRO_LA_RIOJA, "este", 10)[0]).toBeGreaterThan(longitud);
    expect(desplazarPunto(CENTRO_LA_RIOJA, "oeste", 10)[0]).toBeLessThan(longitud);
  });

  it("no pasa de los polos", () => {
    expect(desplazarPunto([0, 89.99995], "norte", 100)[1]).toBe(90);
    expect(desplazarPunto([0, -89.99995], "sur", 100)[1]).toBe(-90);
  });
});

describe("direccionDeLaTecla", () => {
  it("cada flecha corresponde a una dirección", () => {
    expect(direccionDeLaTecla("ArrowUp")).toBe("norte");
    expect(direccionDeLaTecla("ArrowDown")).toBe("sur");
    expect(direccionDeLaTecla("ArrowRight")).toBe("este");
    expect(direccionDeLaTecla("ArrowLeft")).toBe("oeste");
  });

  it("otra tecla no mueve el pin", () => {
    expect(direccionDeLaTecla("Enter")).toBeUndefined();
    expect(direccionDeLaTecla("toString")).toBeUndefined();
  });
});

describe("estaEnLaCiudad (#151)", () => {
  it("acepta la plaza 25 de Mayo y las esquinas de los límites", () => {
    const { oeste, sur, este, norte } = LIMITES_LA_RIOJA;

    expect(estaEnLaCiudad(CENTRO_LA_RIOJA)).toBe(true);
    expect(estaEnLaCiudad([oeste, sur])).toBe(true);
    expect(estaEnLaCiudad([este, norte])).toBe(true);
  });

  it.each([
    ["al norte", [-66.8558, -29.37]],
    ["al sur", [-66.8558, -29.49]],
    ["al este", [-66.77, -29.4131]],
    ["al oeste", [-66.94, -29.4131]],
    ["en Chilecito", [-67.4975, -29.1619]],
    ["en Buenos Aires", [-58.3816, -34.6037]],
  ] as const)("rechaza un punto %s de la ciudad", (_, punto) => {
    expect(estaEnLaCiudad([...punto])).toBe(false);
  });
});
