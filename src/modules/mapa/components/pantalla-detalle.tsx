import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { direccionDeIngresoParaVolverA } from "@/modules/auth";
import { obtenerUsuarioConSesion } from "@/shared/auth";
import type { EstadoReclamo, Rol } from "@/shared/db/schema";
import { EtiquetaDeEstado } from "@/shared/ui/estado-del-reclamo";
import { obtenerDetalleDelReclamo } from "../detalle";
import { obtenerSituacionDeAdhesion } from "../queries";
import { botonDeAdhesion, direccionDelDetalle, idDelDetalle, textoDeAdhesiones } from "../rules";
import { BotonYoTambien } from "./boton-yo-tambien";

/**
 * Pantalla 3, Detalle de reclamo (docs/wireframes): lo que se abre al tocar un pin del mapa.
 * Muestra las fotos, la categoría, el estado, la dirección, cuántos vecinos adhirieron y el botón
 * "Yo también" (M7). Es pública, como el mapa: el botón cambia según quién la mira.
 */
export function PantallaDetalleReclamo({ id }: { id: Promise<string> }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center border-b bg-card px-4 py-3">
        <Link href="/" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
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
      <h1 className="text-2xl font-bold">Reclamo {reclamo.id}</h1>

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
        <dt className="text-muted-foreground">Adhesiones</dt>
        <dd>{textoDeAdhesiones(reclamo.adhesiones)}</dd>
      </dl>

      <Adhesion reclamoId={reclamo.id} estado={reclamo.estado} />
    </article>
  );
}

/** El botón "Yo también", o lo que va en su lugar según quién mira el detalle (`botonDeAdhesion`). */
async function Adhesion({ reclamoId, estado }: { reclamoId: number; estado: EstadoReclamo }) {
  const usuario = await obtenerUsuarioConSesion();
  // Solo hace falta saber si adhirió o si es su reclamo cuando quien mira es un vecino.
  const situacion = usuario?.rol === "vecino" ? await obtenerSituacionDeAdhesion(reclamoId, usuario.id) : undefined;
  const boton = botonDeAdhesion(
    estado,
    usuario && {
      // Better Auth tipa el rol como texto; la base solo admite los de `Rol` (`usuario_rol_valido`).
      rol: usuario.rol as Rol | null | undefined,
      esAutor: situacion?.esAutor ?? false,
      yaAdhirio: situacion?.yaAdhirio ?? false,
    },
  );

  switch (boton.tipo) {
    case "adherir":
      return <BotonYoTambien reclamoId={reclamoId} adherido={boton.adherido} />;
    case "aviso":
      return <p className="text-sm text-muted-foreground">{boton.mensaje}</p>;
    case "ingresar":
      return (
        <p className="text-sm text-muted-foreground">
          {/* Después de entrar, el vecino vuelve a este reclamo (#157). */}
          <Link
            href={direccionDeIngresoParaVolverA(direccionDelDetalle(reclamoId))}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Ingresá
          </Link>{" "}
          para decir &quot;Yo también&quot; y sumarte a este reclamo.
        </p>
      );
    case "ninguno":
      return null;
  }
}

function Cargando() {
  return (
    <p role="status" className="p-4 text-sm text-muted-foreground">
      Cargando el reclamo…
    </p>
  );
}
