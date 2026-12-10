import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { obtenerDetalleDelReclamo } from "../detalle";
import { idDelDetalle, textoDeAdhesiones } from "../rules";

/**
 * Pantalla 3, Detalle de reclamo (docs/wireframes): lo que se abre al tocar un pin del mapa.
 * Muestra las fotos, la categoría, el estado, la dirección y cuántos vecinos adhirieron. Es
 * pública, como el mapa. El botón "Yo también" lo agrega M7.
 */
export function PantallaDetalleReclamo({ id }: { id: Promise<string> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center border-b px-4 py-3">
        <Link href="/" className="text-sm font-medium underline-offset-4 hover:underline">
          ← Volver al mapa
        </Link>
      </header>
      {/* El reclamo se lee de la base al pedir la página, así que solo esto espera. */}
      <Suspense fallback={<Cargando />}>
        <Detalle id={id} />
      </Suspense>
    </main>
  );
}

async function Detalle({ id }: { id: Promise<string> }) {
  const numero = idDelDetalle(await id);
  const reclamo = numero === undefined ? undefined : await obtenerDetalleDelReclamo(numero);
  if (!reclamo) notFound();

  return (
    <article className="flex flex-col gap-4 p-4">
      <h1 className="text-lg font-semibold">Reclamo {reclamo.id}</h1>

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
        <dt className="text-muted-foreground">Adhesiones</dt>
        <dd>{textoDeAdhesiones(reclamo.adhesiones)}</dd>
      </dl>
    </article>
  );
}

function Cargando() {
  return (
    <p role="status" className="p-4 text-sm text-muted-foreground">
      Cargando el reclamo…
    </p>
  );
}
