// Crea y borra los datos de prueba de "Mis reclamos" (R9) y del detalle de mi reclamo (R10). Lo corren
// `mis-reclamos.spec.ts` y el test del manual (`manual-nuevo-reclamo-y-mis-reclamos.spec.ts`), que saca
// sus capturas de estos datos, en un proceso aparte, con tsx, por lo mismo que `reclamos-de-prueba.ts`.
//
//   node --import tsx e2e/mis-reclamos-de-prueba.ts crear   → imprime los datos como JSON
//   node --import tsx e2e/mis-reclamos-de-prueba.ts borrar <id> <id> ...
//
// Registra dos vecinas con sesión: una con cuatro reclamos, uno en cada estado, y otra sin reclamos.
// El reclamo en recibido, el en proceso y el anulado tienen su historial; el recibido y el en proceso,
// descripción y dirección. También un vecino con un reclamo, que no tiene que aparecer en la lista de
// ninguna. Cada corrida usa sus propios usuarios, así no la afectan los reclamos de otros tests. Usa la
// base de DATABASE_URL, que en la computadora es la de desarrollo: por eso borra al terminar.
import { loadEnvConfig } from "@next/env";
import { idDeCategoria } from "./categoria-de-prueba";
import { fotoDeMisReclamos } from "./mis-reclamos-de-prueba-foto";
import { COOKIE_DE_SESION, PREFIJOS_CON_RECLAMOS, registrarConSesion } from "./registrar-de-prueba";

loadEnvConfig(process.cwd());

async function main() {
  // Se importan después de leer los `.env`: necesitan DATABASE_URL y BETTER_AUTH_SECRET al cargarse.
  const { inArray } = await import("drizzle-orm");
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { categoria, historialEstado, reclamo, reclamoFoto, usuario } = await import("@/shared/db/schema");
  const { auth } = await import("@/shared/auth");
  const [accion, ...argumentos] = process.argv.slice(2);
  try {
    if (accion === "crear") {
      await cargarDatosIniciales(db);
      const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
      const bache = idDeCategoria(categorias, "Bache");
      const poda = idDeCategoria(categorias, "Poda");

      // `celular` y `escritorio` corren este script a la vez: el sufijo evita correos repetidos.
      const sufijo = Math.random().toString(36).slice(2, 8);
      const { misReclamos, sinReclamos: prefijoSinReclamos } = PREFIJOS_CON_RECLAMOS;
      const vecina = await registrarConSesion(auth, "Vecina con reclamos", `${misReclamos}-${sufijo}`);
      const sinReclamos = await registrarConSesion(auth, "Vecina sin reclamos", `${prefijoSinReclamos}-${sufijo}`);
      const otro = `e2e-mis-reclamos-otro-${Date.now()}-${sufijo}`;
      await db.insert(usuario).values({ id: otro, nombre: "Otro vecino", email: `${otro}@ejemplo.com` });

      const PLAZA = { x: -66.8558, y: -29.4131 };
      // Fechas distintas, para comprobar el orden: el más nuevo primero.
      const [recibido, enProceso, resuelto, anulado, ajeno] = await db
        .insert(reclamo)
        .values([
          {
            usuarioId: vecina.id,
            categoriaId: bache,
            ubicacion: PLAZA,
            estado: "recibido",
            direccion: "Av. Ortiz de Ocampo y Bolívar",
            descripcion: "Pozo grande frente a la escuela.",
            creadoEn: new Date("2026-03-12T13:41:00Z"),
          },
          {
            usuarioId: vecina.id,
            categoriaId: poda,
            ubicacion: PLAZA,
            estado: "en_proceso",
            direccion: "Calle Flor del Aire 450",
            descripcion: "Una rama grande tapa la vereda.",
            creadoEn: new Date("2026-03-02T13:00:00Z"),
          },
          { usuarioId: vecina.id, categoriaId: bache, ubicacion: PLAZA, estado: "resuelto", creadoEn: new Date("2026-02-20T13:00:00Z") },
          { usuarioId: vecina.id, categoriaId: poda, ubicacion: PLAZA, estado: "anulado", creadoEn: new Date("2026-02-11T13:00:00Z") },
          { usuarioId: otro, categoriaId: bache, ubicacion: PLAZA, estado: "recibido", creadoEn: new Date("2026-03-13T13:00:00Z") },
        ])
        .returning({ id: reclamo.id });
      await db.insert(reclamoFoto).values({ reclamoId: recibido.id, url: fotoDeMisReclamos(vecina.id) });
      // El historial: quién hizo cada cambio no importa, porque el detalle de mi reclamo no lo muestra.
      await db.insert(historialEstado).values([
        // Como al crearlo desde la pantalla, el reclamo en Recibido tiene su primer registro.
        { reclamoId: recibido.id, usuarioId: vecina.id, estadoNuevo: "recibido", creadoEn: new Date("2026-03-12T13:41:00Z") },
        { reclamoId: enProceso.id, usuarioId: vecina.id, estadoNuevo: "recibido", creadoEn: new Date("2026-03-02T13:00:00Z") },
        {
          reclamoId: enProceso.id,
          usuarioId: otro,
          estadoAnterior: "recibido",
          estadoNuevo: "en_proceso",
          observacion: "Se asignó cuadrilla",
          creadoEn: new Date("2026-03-03T12:12:00Z"),
        },
        { reclamoId: anulado.id, usuarioId: vecina.id, estadoNuevo: "recibido", creadoEn: new Date("2026-02-11T13:00:00Z") },
        {
          reclamoId: anulado.id,
          usuarioId: vecina.id,
          estadoAnterior: "recibido",
          estadoNuevo: "anulado",
          creadoEn: new Date("2026-02-11T14:30:00Z"),
        },
      ]);

      console.log(
        JSON.stringify({
          usuarios: [vecina.id, sinReclamos.id, otro],
          cookieConReclamos: { name: COOKIE_DE_SESION, value: vecina.valor },
          cookieSinReclamos: { name: COOKIE_DE_SESION, value: sinReclamos.valor },
          reclamos: { recibido: recibido.id, enProceso: enProceso.id, resuelto: resuelto.id, anulado: anulado.id },
          ajeno: ajeno.id,
        }),
      );
    } else if (accion === "borrar" && argumentos.length > 0) {
      // Las fotos y el historial se borran con el reclamo; las sesiones, con el usuario (`on delete cascade`).
      await db.delete(reclamo).where(inArray(reclamo.usuarioId, argumentos));
      await db.delete(usuario).where(inArray(usuario.id, argumentos));
    } else {
      throw new Error("Uso: mis-reclamos-de-prueba.ts crear | borrar <id> <id> ...");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
