// Comando `npm run db:seed`: carga las áreas y categorías iniciales en la base de DATABASE_URL.
// Corre fuera de Next.js, así que primero lee los `.env` igual que lo hace la app.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  // Se importan después de leer los `.env`: `./index` necesita DATABASE_URL al cargarse.
  const { db } = await import("./index");
  const { cargarDatosIniciales } = await import("./datos-iniciales");
  try {
    const agregadas = await cargarDatosIniciales(db);
    console.log(
      agregadas.areas > 0
        ? `Datos iniciales cargados: ${agregadas.areas} áreas y ${agregadas.categorias} categorías.`
        : "La base ya tiene áreas, así que no se cargó nada: los datos iniciales solo se cargan en una base sin áreas.",
    );
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error("No se pudieron cargar los datos iniciales. ¿Está levantada la base y aplicadas las migraciones?");
  console.error(error);
  process.exitCode = 1;
});
