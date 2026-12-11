import { Pool } from "pg";

/**
 * Crea el pool de conexiones a la base. Si la base corta una conexión que está inactiva en el
 * pool (por ejemplo, al reiniciarse), `pg` emite un evento `error`. Sin nadie que lo escuche,
 * Node lo trata como un error sin manejar y vuelca un rastro largo en el log (#105). Acá se
 * registra con un mensaje claro: el pool descarta esa conexión y la próxima consulta abre otra.
 */
export function crearPool(url: string): Pool {
  const pool = new Pool({ connectionString: url });
  pool.on("error", (error) => console.error(mensajeDeConexionCortada(error)));
  return pool;
}

/** El mensaje que se registra cuando la base corta una conexión inactiva del pool. */
export function mensajeDeConexionCortada(error: Error & { code?: string }): string {
  const causa = error.code ? `${error.code}: ${error.message}` : error.message;
  return `Se cortó una conexión inactiva con la base de datos (${causa}). La próxima consulta abre una nueva.`;
}
