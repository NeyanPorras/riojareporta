import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { buttonVariants } from "@/shared/ui/button";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { cn } from "@/shared/ui/utils";
import { obtenerMisReclamos, type MiReclamo } from "../queries";
import { seAbreDesdeMisReclamos } from "../rules";

/**
 * Pantalla 5, Mis reclamos (docs/wireframes): los reclamos del vecino, del más nuevo al más viejo,
 * con su categoría, su fecha y su estado (R9). Tocar uno abre su detalle, salvo los anulados
 * (`seAbreDesdeMisReclamos`). Solo la abre un vecino: sin sesión lleva al ingreso, y otro rol
 * vuelve a su pantalla principal.
 */
export async function PantallaMisReclamos() {
  const usuario = await requerirRolEnPantalla("vecino");
  const reclamos = await obtenerMisReclamos(usuario.id);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center border-b px-4 py-3">
        <Link href="/" className="text-sm font-medium underline-offset-4 hover:underline">
          ← Volver al mapa
        </Link>
      </header>
      <section className="flex flex-col gap-4 p-4">
        <h1 className="text-lg font-semibold">Mis reclamos</h1>
        {reclamos.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Todavía no hiciste ningún reclamo.</p>
            <Link href="/reclamos/nuevo" className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}>
              + Nuevo reclamo
            </Link>
          </div>
        ) : (
          <ul aria-label="Mis reclamos" className="flex flex-col gap-2">
            {reclamos.map((reclamo) => (
              <li key={reclamo.id}>
                {seAbreDesdeMisReclamos(reclamo.estado) ? (
                  <Link
                    href={`/reclamos/${reclamo.id}`}
                    className={cn(fila, "hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}
                  >
                    <ContenidoDeLaFila reclamo={reclamo} />
                  </Link>
                ) : (
                  <div className={fila}>
                    <ContenidoDeLaFila reclamo={reclamo} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

const fila = "flex items-center gap-3 rounded-lg border p-2";

/** La miniatura, la categoría, el número, la fecha y el estado de un reclamo de la lista. */
function ContenidoDeLaFila({ reclamo }: { reclamo: MiReclamo }) {
  return (
    <>
      {reclamo.foto ? (
        // Las fotos están en Supabase Storage y ya se comprimieron al subirlas (R3).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={reclamo.foto} alt="" loading="lazy" className="size-14 shrink-0 rounded-md bg-muted object-cover" />
      ) : (
        <span aria-hidden="true" className="size-14 shrink-0 rounded-md bg-muted" />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{reclamo.categoria}</span>
        <span className="text-sm text-muted-foreground">
          Reclamo {reclamo.id} · {fechaDelReclamo(reclamo.creadoEn)}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs font-medium">
        {NOMBRE_DEL_ESTADO[reclamo.estado]}
      </span>
    </>
  );
}
