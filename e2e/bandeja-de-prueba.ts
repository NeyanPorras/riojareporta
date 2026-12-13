// Crea y borra reclamos de prueba para los tests de punta a punta de la bandeja (G3) y de la gestión
// de un reclamo (G6 y G7). Lo corren `bandeja.spec.ts` y `gestion-de-reclamo.spec.ts` en un proceso aparte,
// con tsx, por lo mismo que `reclamos-de-prueba.ts`.
//
//   node --import tsx e2e/bandeja-de-prueba.ts crear                → imprime { usuarioId, reclamos } como JSON
//   node --import tsx e2e/bandeja-de-prueba.ts recibido <usuarioId> → imprime { id } de un reclamo nuevo, como JSON
//   node --import tsx e2e/bandeja-de-prueba.ts borrar <usuarioId>
//
// El operador de `preparar-base.ts` es del primer área, Mantenimiento vial, que atiende Bache.
// Se crean dos reclamos de Bache (uno recibido, con 2 adhesiones y dirección; otro en proceso, sin
// nada), uno de Bache anulado y uno de Alumbrado, que es de otra área. Usa la base de DATABASE_URL: por eso borra al terminar.
// Para la gestión (G6), el recibido tiene descripción, dos fotos y el registro de cuando se hizo; el
// que está en proceso tiene además el cambio de estado que hizo el operador, con una observación.
// Para cambiar el estado (G7), `recibido` crea un reclamo de Bache más, del mismo vecino: cada test
// que cambia un estado usa uno propio, así no cambia lo que miran los demás, ni al repetirse.
import { loadEnvConfig } from "@next/env";
import { idDeCategoria } from "./categoria-de-prueba";

loadEnvConfig(process.cwd());

const PLAZA = { x: -66.8558, y: -29.4131 };

async function main() {
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { adhesion, categoria, historialEstado, reclamo, reclamoFoto, usuario } = await import("@/shared/db/schema");
  const { and, eq, like } = await import("drizzle-orm");
  const [accion, usuarioId] = process.argv.slice(2);
  try {
    if (accion === "crear") {
      await cargarDatosIniciales(db);
      const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
      // Antes de crear nada: si falta una categoría, el script falla sin dejar usuarios a medio crear.
      const bache = idDeCategoria(categorias, "Bache");
      const alumbrado = idDeCategoria(categorias, "Alumbrado");
      const id = `e2e-bandeja-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      // Quien hace los reclamos y dos vecinos que adhieren. Todos empiezan con `id`, así se borran juntos.
      await db.insert(usuario).values(
        [id, `${id}-a`, `${id}-b`].map((uid) => ({ id: uid, nombre: "Vecino de la bandeja", email: `${uid}@ejemplo.com` })),
      );
      const [conAdhesiones, sinAdhesiones, anulado, deOtraArea] = await db
        .insert(reclamo)
        .values([
          {
            usuarioId: id,
            categoriaId: bache,
            ubicacion: PLAZA,
            direccion: `Av. de prueba ${id}`,
            descripcion: "Pozo grande frente a la plaza.",
          },
          { usuarioId: id, categoriaId: bache, ubicacion: PLAZA, estado: "en_proceso" },
          { usuarioId: id, categoriaId: bache, ubicacion: PLAZA, estado: "anulado" },
          { usuarioId: id, categoriaId: alumbrado, ubicacion: PLAZA },
        ])
        .returning({ id: reclamo.id });
      await db.insert(adhesion).values([
        { reclamoId: conAdhesiones.id, usuarioId: `${id}-a` },
        { reclamoId: conAdhesiones.id, usuarioId: `${id}-b` },
      ]);
      // Los enlaces son de un almacenamiento de prueba que `gestion-de-reclamo.spec.ts` intercepta. Llevan
      // el id del usuario de prueba porque la base no admite el mismo enlace en dos fotos (#149).
      await db.insert(reclamoFoto).values(
        ["primera", "segunda"].map((nombre) => ({
          reclamoId: conAdhesiones.id,
          url: `https://almacenamiento.e2e.test/fotos/${id}/bandeja-${nombre}.jpg`,
        })),
      );
      // Uno de los operadores que registra `preparar-base.ts`: cada corrida suma uno, y todos se llaman igual.
      const [operador] = await db
        .select({ id: usuario.id })
        .from(usuario)
        .where(and(eq(usuario.rol, "operador"), eq(usuario.nombre, "Operador de prueba")))
        .limit(1);
      const alHacerlo = new Date(Date.now() - 60 * 60 * 1000);
      await db.insert(historialEstado).values([
        { reclamoId: conAdhesiones.id, usuarioId: id, estadoNuevo: "recibido", creadoEn: alHacerlo },
        { reclamoId: sinAdhesiones.id, usuarioId: id, estadoNuevo: "recibido", creadoEn: alHacerlo },
        {
          reclamoId: sinAdhesiones.id,
          usuarioId: operador.id,
          estadoAnterior: "recibido",
          estadoNuevo: "en_proceso",
          observacion: "Se asignó cuadrilla",
        },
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
          categorias: { bache, alumbrado },
        }),
      );
    } else if (accion === "recibido" && usuarioId) {
      const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
      const [{ id }] = await db
        .insert(reclamo)
        .values({ usuarioId, categoriaId: idDeCategoria(categorias, "Bache"), ubicacion: PLAZA })
        .returning({ id: reclamo.id });
      await db.insert(historialEstado).values({ reclamoId: id, usuarioId, estadoNuevo: "recibido" });
      console.log(JSON.stringify({ id }));
    } else if (accion === "borrar" && usuarioId) {
      // Las adhesiones, las fotos y el historial se borran con el reclamo (`on delete cascade`).
      await db.delete(reclamo).where(eq(reclamo.usuarioId, usuarioId));
      await db.delete(usuario).where(like(usuario.id, `${usuarioId}%`));
    } else {
      throw new Error("Uso: bandeja-de-prueba.ts crear | recibido <usuarioId> | borrar <usuarioId>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
