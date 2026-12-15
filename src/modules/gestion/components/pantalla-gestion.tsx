import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirRolEnPantalla, RUTA_BANDEJA } from "@/modules/auth";
import { idDelDetalle } from "@/modules/mapa";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { COLOR_DEL_ESTADO, EtiquetaDeEstado } from "@/shared/ui/estado-del-reclamo";
import { Mapa } from "@/shared/ui/mapa";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { cambiarEstado } from "../actions";
import { obtenerReclamoParaGestionar } from "../queries";
import { estadosSiguientes, lineaDelHistorial, textoDeAdhesionesDeLaGestion } from "../rules";
import { EncabezadoMunicipal } from "./encabezado-municipal";
import { FormularioCambioDeEstado } from "./formulario-cambio-de-estado";

/**
 * Pantalla 9, Gestión de reclamo (docs/wireframes): lo que se abre al tocar una fila de la bandeja.
 * Muestra las fotos, la ubicación en el mapa, la descripción del vecino, los datos del reclamo y su
 * historial de estados, y el formulario para cambiarle el estado (G7).
 * - El operador solo abre los reclamos de su área, como en la bandeja; el administrador, los de todas.
 * - Un reclamo de otra área, uno anulado o una dirección mal escrita muestran "no encontrado".
 * - No muestra quién hizo el reclamo: para gestionarlo no hace falta.
 */
export async function PantallaGestion({ id }: { id: Promise<string> }) {
  const usuario = await requerirRolEnPantalla("operador", "administrador");
  // Todo operador tiene un área: la base no admite uno sin área (ver docs/arquitectura.md).
  const areaId = usuario.rol === "operador" ? (usuario.areaId as number) : undefined;
  const numero = idDelDetalle(await id);
  const reclamo = numero === undefined ? undefined : await obtenerReclamoParaGestionar(numero, areaId);
  if (!reclamo) notFound();

  const posicion: [number, number] = [reclamo.ubicacion.x, reclamo.ubicacion.y];
  const etiquetaDelPin = `Reclamo ${reclamo.id}: ${reclamo.categoria}, ${NOMBRE_DEL_ESTADO[reclamo.estado]}`;

  return (
    <>
      <EncabezadoMunicipal />
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-6 py-6">
        <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Link href={RUTA_BANDEJA} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            ← Bandeja
          </Link>
          <h1 className="text-2xl font-bold">
            Reclamo {reclamo.id} · {reclamo.categoria} · {textoDeAdhesionesDeLaGestion(reclamo.adhesiones)}
          </h1>
        </header>

        <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-4">
            {reclamo.fotos.length > 0 ? (
              <ul aria-label="Fotos del reclamo" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {reclamo.fotos.map((foto, i) => (
                  <li key={foto}>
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

            <Mapa
              className="h-64 overflow-hidden rounded-xl border"
              etiqueta="Mapa con la ubicación del reclamo"
              centro={posicion}
              // Sin `href`: el pin marca dónde está el reclamo, pero no lleva a ningún lado, porque ya se está en su gestión.
              marcadores={[{ id: reclamo.id, posicion, etiqueta: etiquetaDelPin, color: COLOR_DEL_ESTADO[reclamo.estado] }]}
            />
            <p className="text-sm">📍 {reclamo.direccion ?? "Sin dirección cargada"}</p>

            <section aria-labelledby="titulo-descripcion" className="flex flex-col gap-1">
              <h2 id="titulo-descripcion" className="text-sm font-semibold">
                Descripción del vecino
              </h2>
              <p className="text-sm whitespace-pre-line">
                {reclamo.descripcion?.trim() || (
                  <span className="text-muted-foreground">El vecino no escribió una descripción.</span>
                )}
              </p>
            </section>
          </div>

          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 rounded-xl border bg-card p-4 text-sm shadow-sm">
              <dt className="text-muted-foreground">Estado</dt>
              <dd>
                <EtiquetaDeEstado estado={reclamo.estado} />
              </dd>
              <dt className="text-muted-foreground">Área</dt>
              <dd>{reclamo.area}</dd>
              <dt className="text-muted-foreground">Fecha</dt>
              <dd>{fechaDelReclamo(reclamo.creadoEn)}</dd>
            </dl>

            <section aria-labelledby="titulo-historial" className="flex flex-col gap-2">
              <h2 id="titulo-historial" className="text-sm font-semibold">
                Historial
              </h2>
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
                      {lineaDelHistorial(entrada)}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">Todavía no hay cambios de estado.</p>
              )}
            </section>

            <section aria-labelledby="titulo-cambiar-estado" className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-sm">
              <h2 id="titulo-cambiar-estado" className="text-sm font-semibold">
                Cambiar estado
              </h2>
              <FormularioCambioDeEstado
                accion={cambiarEstado.bind(null, reclamo.id)}
                estadoActual={reclamo.estado}
                opciones={estadosSiguientes(reclamo.estado)}
              />
            </section>
          </div>
        </div>
      </main>
    </>
  );
}

/** Lo que se ve mientras se lee el reclamo de la base. */
export function CargandoGestion() {
  return (
    <p role="status" className="mx-auto max-w-5xl px-6 py-6 text-sm text-muted-foreground">
      Cargando el reclamo…
    </p>
  );
}
