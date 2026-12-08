import { customType } from "drizzle-orm/pg-core";
import { parseEWKB } from "drizzle-orm/pg-core/columns/postgis_extension/utils";

// Sistema de coordenadas del GPS (WGS 84). Lo necesita PostGIS para medir distancias en metros.
export const SRID_GPS = 4326;

// Un punto del mapa: `x` es la longitud e `y` la latitud.
export type PuntoGps = { x: number; y: number };

// Columna PostGIS para un punto GPS. Se usa en lugar de `geometry` de Drizzle porque esa
// ignora la opción `srid` y crea la columna sin sistema de coordenadas.
export const puntoGps = customType<{ data: PuntoGps; driverData: string }>({
  dataType() {
    return `geometry(point, ${SRID_GPS})`;
  },
  toDriver({ x, y }) {
    return `SRID=${SRID_GPS};POINT(${x} ${y})`;
  },
  fromDriver(valor) {
    const [x, y] = parseEWKB(valor);
    return { x, y };
  },
});
