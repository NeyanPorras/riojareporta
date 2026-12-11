// Test de integración del pool de conexiones (#105), contra la base de tests real (`npm run test:int`).
import { Client } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearPool } from "./pool";

const url = process.env.DATABASE_URL!;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("crearPool", () => {
  it("si la base corta una conexión inactiva, lo registra con un mensaje claro y el pool sigue funcionando", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const pool = crearPool(url);
    try {
      // Una conexión que queda inactiva en el pool, como entre dos pedidos de la app.
      const cliente = await pool.connect();
      const {
        rows: [{ pid }],
      } = await cliente.query<{ pid: number }>("select pg_backend_pid() as pid");
      cliente.release();

      // La base la corta, como al reiniciarse (`docker compose restart`).
      const administrador = new Client({ connectionString: url });
      await administrador.connect();
      await administrador.query("select pg_terminate_backend($1)", [pid]);
      await administrador.end();

      await vi.waitFor(() => expect(registro).toHaveBeenCalledOnce());
      expect(registro).toHaveBeenCalledWith(
        "Se cortó una conexión inactiva con la base de datos (57P01: terminating connection due to administrator command). La próxima consulta abre una nueva.",
      );
      // La próxima consulta funciona, con una conexión nueva.
      expect((await pool.query<{ uno: number }>("select 1 as uno")).rows).toEqual([{ uno: 1 }]);
    } finally {
      await pool.end();
    }
  });
});
