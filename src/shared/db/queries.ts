import { sql } from "drizzle-orm";
import { db } from "./index";

type EstadoBase = { postgres: string; postgis: string };

// Consulta de prueba: confirma que la app llega a la base y que PostGIS está activo.
export async function obtenerEstadoBase(): Promise<EstadoBase> {
  const resultado = await db.execute<EstadoBase>(
    sql`select split_part(current_setting('server_version'), ' ', 1) as postgres, postgis_lib_version() as postgis`,
  );
  return resultado.rows[0];
}
