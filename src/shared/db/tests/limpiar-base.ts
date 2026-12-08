// Vacía todas las tablas del esquema entre un test de integración y otro, para que cada test
// empiece con la base vacía y los `id` desde 1. Se usa en un `beforeEach`.
import { getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { db } from "../index";
import * as schema from "../schema";

const tablas = Object.values(schema)
  .filter((valor) => is(valor, PgTable))
  .map((tabla) => `"${getTableName(tabla)}"`);

export async function limpiarBase() {
  // Segunda protección, además de la de `urlBaseDeTests`: nunca vaciar una base que no sea de tests.
  const { rows } = await db.execute<{ base: string }>(sql`select current_database() as base`);
  if (!rows[0].base.endsWith("_test")) {
    throw new Error(`limpiarBase solo vacía bases de tests, y la conexión apunta a "${rows[0].base}".`);
  }
  await db.execute(sql.raw(`truncate table ${tablas.join(", ")} restart identity cascade`));
}
