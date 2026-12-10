// Crea y borra reclamos de prueba para los tests de punta a punta de la bandeja (G3). Lo corre
// `bandeja.spec.ts` en un proceso aparte, con tsx, por lo mismo que `reclamos-de-prueba.ts`.
//
//   node --import tsx e2e/bandeja-de-prueba.ts crear            → imprime { usuarioId, reclamos } como JSON
//   node --import tsx e2e/bandeja-de-prueba.ts borrar <usuarioId>
//
// El operador de `preparar-base.ts` es del primer área, Mantenimiento vial, que atiende Bache.
// Se crean dos reclamos de Bache (uno recibido, con 2 adhesiones y dirección; otro en proceso, sin
// nada), uno de Bache anulado y uno de Alumbrado, que es de otra área. Usa la base de DATABASE_URL: por eso borra al terminar.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const PLAZA = { x: -66.8558, y: -29.4131 };

async function main() {
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { adhesion, categoria, reclamo, usuario } = await import("@/shared/db/schema");
  const { eq, like } = await import("drizzle-orm");
  const [accion, usuarioId] = process.argv.slice(2);
  try {
    if (accion === "crear") {
      await cargarDatosIniciales(db);
      const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
      const idDe = (nombre: string) => categorias.find((c) => c.nombre === nombre)!.id;
      const id = `e2e-bandeja-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      // Quien hace los reclamos y dos vecinos que adhieren. Todos empiezan con `id`, así se borran juntos.
      await db.insert(usuario).values(
        [id, `${id}-a`, `${id}-b`].map((uid) => ({ id: uid, nombre: "Vecino de la bandeja", email: `${uid}@ejemplo.com` })),
      );
      const [conAdhesiones, sinAdhesiones, anulado, deOtraArea] = await db
        .insert(reclamo)
        .values([
          { usuarioId: id, categoriaId: idDe("Bache"), ubicacion: PLAZA, direccion: `Av. de prueba ${id}` },
          { usuarioId: id, categoriaId: idDe("Bache"), ubicacion: PLAZA, estado: "en_proceso" },
          { usuarioId: id, categoriaId: idDe("Bache"), ubicacion: PLAZA, estado: "anulado" },
          { usuarioId: id, categoriaId: idDe("Alumbrado"), ubicacion: PLAZA },
        ])
        .returning({ id: reclamo.id });
      await db.insert(adhesion).values([
        { reclamoId: conAdhesiones.id, usuarioId: `${id}-a` },
        { reclamoId: conAdhesiones.id, usuarioId: `${id}-b` },
      ]);
      console.log(
        JSON.stringify({
          usuarioId: id,
          reclamos: {
            conAdhesiones: conAdhesiones.id,
            sinAdhesiones: sinAdhesiones.id,
            anulado: anulado.id,
            deOtraArea: deOtraArea.id,
          },
          // Para los filtros por categoría (G4).
          categorias: { bache: idDe("Bache"), alumbrado: idDe("Alumbrado") },
        }),
      );
    } else if (accion === "borrar" && usuarioId) {
      // Las adhesiones se borran con el reclamo y con el usuario (`on delete cascade`).
      await db.delete(reclamo).where(eq(reclamo.usuarioId, usuarioId));
      await db.delete(usuario).where(like(usuario.id, `${usuarioId}%`));
    } else {
      throw new Error("Uso: bandeja-de-prueba.ts crear | borrar <usuarioId>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
