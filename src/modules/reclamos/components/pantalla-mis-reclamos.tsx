import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { buttonVariants } from "@/shared/ui/button";
import { EtiquetaDeEstado } from "@/shared/ui/estado-del-reclamo";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { IconoDeCategoria } from "@/shared/ui/icono-de-categoria";
import { cn } from "@/shared/ui/utils";
import { obtenerMisReclamos, type MiReclamo } from "../queries";
import { direccionDeMiReclamo } from "../rules";

/**
 * Pantalla 5, Mis reclamos (docs/wireframes): los reclamos del vecino, del más nuevo al más viejo,
 * con su categoría, su fecha y su estado (R9). Tocar uno abre el detalle de mi reclamo (pantalla 6,
 * R10), también si está anulado. Solo la abre un vecino: sin sesión lleva al ingreso, y otro rol
 * vuelve a su pantalla principal. No tiene "Volver al mapa": la pestaña Mapa de la barra hace lo mismo
 * (#138, wireframe 5).
 */
export async function PantallaMisReclamos() {
  const usuario = await requerirRolEnPantalla("vecino");
  const reclamos = await obtenerMisReclamos(usuario.id);

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col">
      <section className="flex flex-col gap-4 p-4">
        <h1 className="text-2xl font-bold">Mis reclamos</h1>
        {reclamos.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
            <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ClipboardList className="size-7" />
            </span>
            <p className="text-sm text-muted-foreground">Todavía no hiciste ningún reclamo.</p>
            <Link href="/reclamos/nuevo" className={cn(buttonVariants({ size: "lg" }), "h-12 w-full rounded-full text-base")}>
              + Nuevo reclamo
            </Link>
          </div>
        ) : (
          <ul aria-label="Mis reclamos" className="flex flex-col gap-2">
            {reclamos.map((reclamo) => (
              <li key={reclamo.id}>
                <Link
                  href={direccionDeMiReclamo(reclamo.id)}
                  className="flex items-center gap-3 rounded-xl border bg-card p-2.5 shadow-sm transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ContenidoDeLaFila reclamo={reclamo} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

/**
 * La miniatura, la categoría, el número, la fecha y el estado de un reclamo de la lista. Sin fotos,
 * la miniatura es el ícono de la categoría (#231).
 */
function ContenidoDeLaFila({ reclamo }: { reclamo: MiReclamo }) {
  return (
    <>
      {reclamo.foto ? (
        // Las fotos están en Supabase Storage y ya se comprimieron al subirlas (R3).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={reclamo.foto} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg bg-muted object-cover" />
      ) : (
        <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <IconoDeCategoria nombre={reclamo.categoria} className="size-6" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{reclamo.categoria}</span>
        <span className="text-sm text-muted-foreground">
          Reclamo {reclamo.id} · {fechaDelReclamo(reclamo.creadoEn)}
        </span>
      </span>
      <EtiquetaDeEstado estado={reclamo.estado} />
    </>
  );
}
