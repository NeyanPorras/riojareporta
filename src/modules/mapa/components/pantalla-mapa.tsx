import Link from "next/link";
import { cache, Suspense } from "react";
import { obtenerCategoriasParaReclamar } from "@/modules/reclamos";
import { buttonVariants } from "@/shared/ui/button";
import { Mapa } from "@/shared/ui/mapa";
import { cn } from "@/shared/ui/utils";
import { obtenerReclamosDelMapa } from "../queries";
import { avisoSinReclamos, categoriaDelFiltro, direccionDelFiltro, marcadorDeReclamo } from "../rules";

/** Valor del parámetro `?categoria=` de la dirección, tal como lo entrega Next. */
type ParametroCategoria = Promise<string | string[] | undefined>;

// El filtro y el mapa piden las categorías en el mismo pedido: `cache` las lee de la base una sola vez.
const obtenerCategoriasDelFiltro = cache(obtenerCategoriasParaReclamar);

/**
 * Pantalla 2, Mapa (docs/wireframes): la pantalla principal del vecino. Muestra los reclamos de
 * todos los vecinos como pines; tocar uno abre su detalle (M5). Los chips de arriba filtran por
 * categoría (M4), con la categoría elegida en la dirección (`/?categoria=3`), así el filtro se
 * puede compartir y se mantiene al volver del detalle. El botón "+ Nuevo reclamo" lleva al
 * formulario (pantalla 4) y "Mis reclamos", a la lista de los reclamos propios (pantalla 5).
 */
export function PantallaMapa({ categoria }: { categoria: ParametroCategoria }) {
  return (
    <main className="relative flex h-dvh flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <h1 className="text-lg font-semibold">RiojaReporta</h1>
        <Link href="/mis-reclamos" className="text-sm font-medium underline-offset-4 hover:underline">
          Mis reclamos
        </Link>
      </header>
      {/* Las categorías y los reclamos se leen de la base al pedir la página, así que solo esto espera. */}
      <Suspense fallback={<FiltroCargando />}>
        <FiltroDeCategorias categoria={categoria} />
      </Suspense>
      <Suspense fallback={<CargandoMapa />}>
        <MapaConReclamos categoria={categoria} />
      </Suspense>
      <Link
        href="/reclamos/nuevo"
        className={cn(buttonVariants({ size: "lg" }), "absolute right-4 bottom-12 z-10 h-11 px-4 shadow-lg")}
      >
        + Nuevo reclamo
      </Link>
    </main>
  );
}

async function FiltroDeCategorias({ categoria }: { categoria: ParametroCategoria }) {
  const [valor, categorias] = await Promise.all([categoria, obtenerCategoriasDelFiltro()]);
  const elegida = categoriaDelFiltro(valor, categorias);
  const opciones = [{ id: undefined, nombre: "Todos" }, ...categorias];

  return (
    <nav aria-label="Filtrar por categoría" className="border-b">
      <ul className="flex gap-2 overflow-x-auto px-4 py-2">
        {opciones.map((opcion) => {
          const activa = opcion.id === elegida;
          return (
            <li key={opcion.id ?? "todos"} className="shrink-0">
              <Link
                href={direccionDelFiltro(opcion.id)}
                aria-current={activa ? "page" : undefined}
                className={cn(buttonVariants({ variant: activa ? "default" : "outline", size: "sm" }), "h-9 rounded-full px-3.5")}
              >
                {opcion.nombre}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function MapaConReclamos({ categoria }: { categoria: ParametroCategoria }) {
  const [valor, categorias] = await Promise.all([categoria, obtenerCategoriasDelFiltro()]);
  const categoriaId = categoriaDelFiltro(valor, categorias);
  const reclamos = await obtenerReclamosDelMapa({ categoriaId });
  const elegida = categorias.find((categoria) => categoria.id === categoriaId);
  const aviso = reclamos.length === 0 ? avisoSinReclamos(elegida?.nombre) : "";

  return (
    <div className="relative flex flex-1 flex-col">
      {/* El aviso de "No se pudo cargar el mapa" va por encima del botón "+ Nuevo reclamo". */}
      <Mapa className="h-auto flex-1" claseDelAviso="bottom-28" marcadores={reclamos.map(marcadorDeReclamo)} />
      {/* Siempre está en la página, así el lector de pantalla anuncia el aviso cuando cambia el filtro. */}
      <p
        role="status"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-3 z-10 mx-auto w-fit rounded-full bg-background/90 px-4 py-2 text-sm shadow",
          !aviso && "sr-only",
        )}
      >
        {aviso}
      </p>
    </div>
  );
}

// Mismo alto que el filtro (chips de 36 px y 8 px arriba y abajo), para que el mapa no salte al cargarse.
function FiltroCargando() {
  return (
    <div className="border-b px-4 py-2">
      <div className="h-9" />
    </div>
  );
}

function CargandoMapa() {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted text-sm text-muted-foreground" role="status">
      Cargando el mapa…
    </div>
  );
}
