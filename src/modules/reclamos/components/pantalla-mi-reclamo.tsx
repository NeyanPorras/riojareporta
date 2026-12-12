import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirRolEnPantalla } from "@/modules/auth";
import { idDelDetalle, textoDeAdhesiones } from "@/modules/mapa";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { anularReclamo } from "../actions";
import { obtenerMiReclamo } from "../queries";
import { lineaDeMiHistorial, puedeAnular } from "../rules";
import { BotonAnular } from "./boton-anular";

/**
 * Pantalla 6, Detalle de mi reclamo (docs/wireframes): lo que se abre al tocar un reclamo de
 * "Mis reclamos" (R10). Muestra lo mismo que el detalle público (pantalla 3), más la descripción
 * que escribió el vecino, la fecha y el historial de estados. También abre los anulados.
 * - Solo la abre un vecino: sin sesión lleva al ingreso, y otro rol vuelve a su pantalla principal.
 * - Un reclamo de otro vecino o una dirección mal escrita muestran "no encontrado".
 * - Mientras el reclamo está en Recibido, muestra el botón "Anular reclamo" (R11), que pide
 *   confirmación. En otro estado no aparece, y la acción `anularReclamo` también lo rechaza.
 */
export async function PantallaMiReclamo({ id }: { id: Promise<string> }) {
  const usuario = await requerirRolEnPantalla("vecino");
  const numero = idDelDetalle(await id);
  const reclamo = numero === undefined ? undefined : await obtenerMiReclamo(numero, usuario.id);
  if (!reclamo) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center border-b px-4 py-3">
        <Link href="/mis-reclamos" className="text-sm font-medium underline-offset-4 hover:underline">
          ← Mis reclamos
        </Link>
      </header>
      <article className="flex flex-col gap-4 p-4">
        <h1 className="text-lg font-semibold">Mi reclamo {reclamo.id}</h1>

        {reclamo.fotos.length > 0 ? (
          <ul aria-label="Fotos del reclamo" className="flex snap-x gap-2 overflow-x-auto">
            {reclamo.fotos.map((foto, i) => (
              <li key={foto} className="w-4/5 shrink-0 snap-start">
                {/* Las fotos están en Supabase Storage y ya se comprimieron al subirlas (R3). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={foto}
                  alt={`Foto ${i + 1} de ${reclamo.fotos.length}`}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-lg bg-muted object-cover"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">Este reclamo no tiene fotos.</p>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Categoría</dt>
          <dd>{reclamo.categoria}</dd>
          <dt className="text-muted-foreground">Estado</dt>
          <dd>{NOMBRE_DEL_ESTADO[reclamo.estado]}</dd>
          <dt className="text-muted-foreground">Dirección</dt>
          <dd>{reclamo.direccion ?? "Sin dirección cargada"}</dd>
          <dt className="text-muted-foreground">Descripción</dt>
          <dd className="whitespace-pre-line">{reclamo.descripcion ?? "Sin descripción"}</dd>
          <dt className="text-muted-foreground">Fecha</dt>
          <dd>{fechaDelReclamo(reclamo.creadoEn)}</dd>
          <dt className="text-muted-foreground">Adhesiones</dt>
          <dd>{textoDeAdhesiones(reclamo.adhesiones)}</dd>
        </dl>

        <section aria-labelledby="titulo-historial" className="flex flex-col gap-2">
          <h2 id="titulo-historial" className="text-sm font-semibold">
            Historial
          </h2>
          {/* Todo reclamo tiene al menos el registro de cuando se hizo (`crearReclamo`), pero uno
              cargado de otra forma podría no tenerlo. */}
          {reclamo.historial.length > 0 ? (
            <ol aria-labelledby="titulo-historial" className="flex flex-col gap-2 border-l pl-4 text-sm">
              {reclamo.historial.map((entrada, i) => (
                <li key={i}>{lineaDeMiHistorial(entrada)}</li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Todavía no hay cambios de estado.</p>
          )}
        </section>

        {puedeAnular(reclamo.estado) && <BotonAnular id={reclamo.id} anular={anularReclamo} />}
      </article>
    </main>
  );
}
