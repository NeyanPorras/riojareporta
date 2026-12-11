// Crea y borra un reclamo de prueba para el aviso de reclamo cercano (M9). Lo corre
// `nuevo-reclamo-ubicacion.spec.ts` en un proceso aparte, con tsx, por lo mismo que `reclamos-de-prueba.ts`.
//
//   node --import tsx e2e/reclamo-cercano-de-prueba.ts crear <longitud> <latitud>   → imprime { usuarioId, id } como JSON
//   node --import tsx e2e/reclamo-cercano-de-prueba.ts borrar <usuarioId>
//
// El reclamo es de Bache, está recibido y lo hizo otra vecina. Usa la base de DATABASE_URL: por eso borra al terminar.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { categoria, reclamo, usuario } = await import("@/shared/db/schema");
  const { eq } = await import("drizzle-orm");
  const [accion, primero, segundo] = process.argv.slice(2);
  try {
    if (accion === "crear" && primero && segundo) {
      await cargarDatosIniciales(db);
      const [bache] = await db.select({ id: categoria.id }).from(categoria).where(eq(categoria.nombre, "Bache"));
      const usuarioId = `e2e-cercano-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(usuario).values({ id: usuarioId, nombre: "Vecina que ya reclamó", email: `${usuarioId}@ejemplo.com` });
      const [{ id }] = await db
        .insert(reclamo)
        .values({ usuarioId, categoriaId: bache.id, ubicacion: { x: Number(primero), y: Number(segundo) } })
        .returning({ id: reclamo.id });
      console.log(JSON.stringify({ usuarioId, id }));
    } else if (accion === "borrar" && primero) {
      // Las adhesiones y el historial se borran con el reclamo (`on delete cascade`).
      await db.delete(reclamo).where(eq(reclamo.usuarioId, primero));
      await db.delete(usuario).where(eq(usuario.id, primero));
    } else {
      throw new Error("Uso: reclamo-cercano-de-prueba.ts crear <longitud> <latitud> | borrar <usuarioId>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
