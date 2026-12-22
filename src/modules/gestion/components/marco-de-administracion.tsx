import Link from "next/link";
import { buttonVariants } from "@/shared/ui/button";
import { cn } from "@/shared/ui/utils";
import { EncabezadoMunicipal } from "./encabezado-municipal";
import { RUTA_AREAS, RUTA_CATEGORIAS, RUTA_OPERADORES } from "../rules";

// Secciones de la pantalla 10 (docs/wireframes).
const SECCIONES = [
  { nombre: "Categorías", ruta: RUTA_CATEGORIAS },
  { nombre: "Áreas", ruta: RUTA_AREAS },
  { nombre: "Operadores", ruta: RUTA_OPERADORES },
] as const;

type Seccion = (typeof SECCIONES)[number]["nombre"];

/**
 * Lo común de la pantalla 10, Administración: la barra con la marca y la vuelta a la bandeja, el
 * título y las secciones,
 * con la actual marcada. Cada sección va en su propia dirección, así se puede volver a ella.
 */
export function MarcoDeAdministracion({ seccion, children }: { seccion: Seccion; children: React.ReactNode }) {
  return (
    <>
      <EncabezadoMunicipal enlaces={[{ nombre: "Bandeja", href: "/bandeja" }]} />
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-6 py-6">
        <h1 className="text-2xl font-bold">Administración</h1>
        <nav aria-label="Secciones de administración" className="flex gap-2">
          {SECCIONES.map(({ nombre, ruta }) => (
            <Link
              key={ruta}
              href={ruta}
              aria-current={nombre === seccion ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: nombre === seccion ? "default" : "outline", size: "sm" }),
                "h-9 rounded-full px-3.5",
              )}
            >
              {nombre}
            </Link>
          ))}
        </nav>
        {children}
      </main>
    </>
  );
}
