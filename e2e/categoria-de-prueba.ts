// Los scripts que crean reclamos de prueba (`reclamos-de-prueba.ts`, `bandeja-de-prueba.ts` y
// `reclamo-cercano-de-prueba.ts`) usan las categorías iniciales, buscadas por nombre. Corren contra
// la base de DATABASE_URL, que en la computadora es la de desarrollo. Ahí alguien puede haber
// renombrado una desde Administración (G8), y `db:seed` no la vuelve a crear, porque solo carga los
// datos iniciales en una base sin áreas (#113). Sin esto, el script fallaría con un `TypeError`
// que no dice por qué.

/** Devuelve el id de la categoría con ese nombre, o falla explicando qué hacer si no está. */
export function idDeCategoria(categorias: readonly { id: number; nombre: string }[], nombre: string): number {
  const encontrada = categorias.find((categoria) => categoria.nombre === nombre);
  if (!encontrada) {
    throw new Error(
      `No está la categoría "${nombre}" en la base, y los tests de punta a punta la necesitan. ` +
        "Si la renombraron desde Administración, volvé a ponerle ese nombre, o corré los tests con una base nueva: " +
        "`npm run db:seed` no la vuelve a crear en una base que ya tiene áreas.",
    );
  }
  return encontrada.id;
}
