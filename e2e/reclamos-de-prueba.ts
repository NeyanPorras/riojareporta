// Crea y borra reclamos de prueba para los tests de punta a punta del mapa. Lo corre
// `mapa.spec.ts` en un proceso aparte, con tsx, igual que `npm run db:seed`: el código de la app
// no se importa dentro de Playwright, porque con Node 22 falla al cargarse (ver docs/pruebas.md).
//
//   node --import tsx e2e/reclamos-de-prueba.ts crear <fila>   → imprime { usuarioId, reclamos, paraAdherir, categoriaVacia } como JSON
//   node --import tsx e2e/reclamos-de-prueba.ts borrar <usuarioId>
//
// Usa la base de DATABASE_URL, que en la computadora es la de desarrollo: por eso borra al terminar.
import { loadEnvConfig } from "@next/env";
import { idDeCategoria } from "./categoria-de-prueba";

loadEnvConfig(process.cwd());

// Alrededor de la plaza 25 de Mayo, donde se centra el mapa, para que los pines se vean sin moverlo.
// Los tests corren en paralelo y cada proceso crea sus reclamos: cada uno usa su propia fila de
// pines, separada de las demás, para que un pin no tape a otro y el test toque el que busca.
// MapLibre usa teselas de 512 píxeles, así que con el zoom inicial 0,008 grados de longitud son
// unos 90 píxeles y 0,003 de latitud, unos 40 (el pin mide 32). Los 4 pines de una fila quedan a
// 135 píxeles del centro como mucho, dentro de la pantalla del celular (375 de ancho).
// La fila 0 va en el centro, la 1 arriba, la 2 abajo, la 3 más arriba y la 4 más abajo; desde la 5,
// todas arriba. Abajo del centro entran solo dos filas (80 píxeles): con la barra de pestañas (#138),
// en la computadora el aviso de "no se pudo cargar el mapa" empieza unos 100 píxeles debajo del
// centro, y una tercera fila quedaba debajo de él. Arriba hay lugar hasta el encabezado: Playwright
// usa la mitad de los núcleos, y con 8 procesos la última fila queda 200 píxeles arriba del centro.
function pasoDeLaFila(fila: number): number {
  if (fila <= 4) return Math.ceil(fila / 2) * (fila % 2 === 1 ? 1 : -1);
  return fila - 2;
}

function ubicaciones(fila: number) {
  const latitud = -29.4131 + pasoDeLaFila(fila) * 0.003;
  return [-0.012, -0.004, 0.004, 0.012].map((desplazamiento) => ({ x: -66.8558 + desplazamiento, y: latitud }));
}

async function main() {
  const { db } = await import("@/shared/db");
  const { cargarDatosIniciales } = await import("@/shared/db/datos-iniciales");
  const { adhesion, categoria, reclamo, reclamoFoto, usuario } = await import("@/shared/db/schema");
  const { and, asc, eq, exists, inArray, ne, not } = await import("drizzle-orm");
  const [accion, argumento] = process.argv.slice(2);
  try {
    if (accion === "crear") {
      const ubicacion = ubicaciones(Number(argumento ?? 0));
      await cargarDatosIniciales(db);
      const categorias = await db.select({ id: categoria.id, nombre: categoria.nombre }).from(categoria);
      // Antes de crear nada: si falta una categoría, el script falla sin dejar usuarios a medio crear.
      const bache = idDeCategoria(categorias, "Bache");
      const alumbrado = idDeCategoria(categorias, "Alumbrado");
      const id = `e2e-mapa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      // El segundo vecino adhiere al reclamo recibido, para el detalle (M5): nadie adhiere a su propio reclamo.
      const vecino = `${id}-adhiere`;
      await db.insert(usuario).values([
        { id, nombre: "Vecina del mapa", email: `${id}@ejemplo.com` },
        { id: vecino, nombre: "Vecino que adhiere", email: `${vecino}@ejemplo.com` },
      ]);
      const creados = await db
        .insert(reclamo)
        .values([
          {
            usuarioId: id,
            categoriaId: bache,
            ubicacion: ubicacion[0],
            estado: "recibido",
            direccion: "San Nicolás de Bari 500",
          },
          { usuarioId: id, categoriaId: bache, ubicacion: ubicacion[1], estado: "en_proceso" },
          { usuarioId: id, categoriaId: bache, ubicacion: ubicacion[2], estado: "anulado" },
          // Para el filtro por categoría (M4).
          { usuarioId: id, categoriaId: alumbrado, ubicacion: ubicacion[3], estado: "resuelto" },
        ])
        .returning({ id: reclamo.id, estado: reclamo.estado });
      // El reclamo recibido tiene dos fotos y una adhesión, para el detalle (M5). Los enlaces son de un
      // almacenamiento de prueba que `detalle-reclamo.spec.ts` intercepta. Llevan el id del usuario de
      // prueba porque la base no admite el mismo enlace en dos fotos (#149).
      const recibido = creados.find((r) => r.estado === "recibido")!.id;
      await db.insert(reclamoFoto).values(
        ["primera", "segunda"].map((nombre) => ({
          reclamoId: recibido,
          url: `https://almacenamiento.e2e.test/fotos/${id}/${nombre}.jpg`,
        })),
      );
      await db.insert(adhesion).values({ reclamoId: recibido, usuarioId: vecino });
      // Un reclamo recibido aparte, para que la vecina de prueba toque "Yo también" (M7) sin cambiar
      // las adhesiones que miran los demás tests. Va unos 5 km al norte, fuera de la pantalla del
      // mapa, para que su pin no tape a los otros.
      const [{ id: paraAdherir }] = await db
        .insert(reclamo)
        .values({
          usuarioId: id,
          categoriaId: bache,
          ubicacion: { x: ubicacion[0].x, y: ubicacion[0].y + 0.05 },
          estado: "recibido",
        })
        .returning({ id: reclamo.id });
      // Una categoría activa sin reclamos en el mapa, para probar el aviso de mapa vacío. No se crea
      // una aparte porque aparecería en el paso 1 del nuevo reclamo, que se prueba en paralelo.
      // Bache y Alumbrado ya tienen los reclamos de arriba; ningún test crea de las otras.
      const [categoriaVacia = null] = await db
        .select({ id: categoria.id, nombre: categoria.nombre })
        .from(categoria)
        .where(
          and(
            eq(categoria.activa, true),
            not(
              exists(
                db
                  .select({ id: reclamo.id })
                  .from(reclamo)
                  .where(and(eq(reclamo.categoriaId, categoria.id), ne(reclamo.estado, "anulado"))),
              ),
            ),
          ),
        )
        .orderBy(asc(categoria.id))
        .limit(1);
      console.log(JSON.stringify({ usuarioId: id, reclamos: creados, paraAdherir, categoriaVacia }));
    } else if (accion === "borrar" && argumento) {
      const usuarioId = argumento;
      // El historial, las fotos y las adhesiones se borran con el reclamo (`on delete cascade`).
      await db.delete(reclamo).where(eq(reclamo.usuarioId, usuarioId));
      await db.delete(usuario).where(inArray(usuario.id, [usuarioId, `${usuarioId}-adhiere`]));
    } else {
      throw new Error("Uso: reclamos-de-prueba.ts crear <fila> | borrar <usuarioId>");
    }
  } finally {
    await db.$client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
