// Preparación global de los tests de integración (`globalSetup` de vitest.int.config.mts).
// Corre una vez antes de todos los tests: borra la base de tests, la vuelve a crear y le
// aplica las migraciones de `drizzle/`. Así cada corrida empieza de cero y, de paso, se
// comprueba que las migraciones funcionan sobre una base vacía.
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { nombreDeBase, urlBaseDeTests, urlDeMantenimiento } from "./url-base-tests";

async function conectar(url: string): Promise<Client> {
  const cliente = new Client({ connectionString: url });
  try {
    await cliente.connect();
  } catch (error) {
    throw new Error(
      "No se pudo conectar a PostgreSQL para los tests de integración. ¿Está levantada la base? Correr `docker compose up -d`.",
      { cause: error },
    );
  }
  return cliente;
}

export default async function prepararBaseDeTests() {
  const url = urlBaseDeTests(process.env);
  // `urlBaseDeTests` ya validó el nombre: solo minúsculas, números y guiones bajos.
  const nombre = nombreDeBase(url);

  const mantenimiento = await conectar(urlDeMantenimiento(url));
  try {
    await mantenimiento.query(`drop database if exists "${nombre}" with (force)`);
    await mantenimiento.query(`create database "${nombre}"`);
  } finally {
    await mantenimiento.end();
  }

  const cliente = await conectar(url);
  try {
    await migrate(drizzle(cliente), { migrationsFolder: join(process.cwd(), "drizzle") });
  } finally {
    await cliente.end();
  }
}
