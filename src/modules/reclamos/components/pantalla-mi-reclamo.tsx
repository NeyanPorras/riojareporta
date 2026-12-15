import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirRolEnPantalla } from "@/modules/auth";
import { idDelDetalle, textoDeAdhesiones } from "@/modules/mapa";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { COLOR_DEL_ESTADO, EtiquetaDeEstado } from "@/shared/ui/estado-del-reclamo";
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
      <header className="flex items-center border-b bg-card px-4 py-3">
        <Link href="/mis-reclamos" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          ← Mis reclamos
        </Link>
      </header>
      <article className="flex flex-col gap-4 p-4">
        <h1 className="text-2xl font-bold">Mi reclamo {reclamo.id}</h1>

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
                  className="aspect-[4/3] w-full rounded-xl bg-muted object-cover"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Este reclamo no tiene fotos.</p>
        )}

        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 rounded-xl border bg-card p-4 text-sm shadow-sm">
          <dt className="text-muted-foreground">Categoría</dt>
          <dd>{reclamo.categoria}</dd>
          <dt className="text-muted-foreground">Estado</dt>
          <dd>
            <EtiquetaDeEstado estado={reclamo.estado} />
          </dd>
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
            <ol aria-labelledby="titulo-historial" className="ml-1 flex flex-col gap-3 border-l-2 pl-4 text-sm">
              {reclamo.historial.map((entrada, i) => (
                <li key={i} className="relative">
                  {/* Un punto del color del estado sobre la línea del historial. */}
                  <span
                    aria-hidden="true"
                    className="absolute top-1 -left-[23px] size-3 rounded-full ring-2 ring-background"
                    style={{ backgroundColor: COLOR_DEL_ESTADO[entrada.estadoNuevo] }}
                  />
                  {lineaDeMiHistorial(entrada)}
                </li>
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
