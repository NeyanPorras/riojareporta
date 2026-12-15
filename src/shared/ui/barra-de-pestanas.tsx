"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./utils";

/**
 * Una pestaña de la barra: su nombre, la pantalla a la que lleva y, si tiene, su ícono (#231). El
 * ícono es un elemento ya armado (`<MapIcon />`) y no el componente, para poder pasarlo desde una
 * pantalla del servidor.
 */
export type Pestana = { nombre: string; href: string; icono?: React.ReactNode };

/**
 * Barra de pestañas de abajo (docs/wireframes, pantallas 2, 5 y 7). Cada pestaña es un enlace, y la
 * de la pantalla actual se ve marcada y tiene `aria-current="page"`, así un lector de pantalla dice
 * dónde está. Va dentro de un `<nav>` con nombre, para distinguirlo de otras navegaciones.
 */
export function BarraDePestanas({ pestanas, etiqueta }: { pestanas: readonly Pestana[]; etiqueta: string }) {
  const ruta = usePathname();
  return (
    <nav aria-label={etiqueta} className="border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md">
        {pestanas.map(({ nombre, href, icono }) => {
          const actual = ruta === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={cn(
                  "group flex h-16 flex-col items-center justify-center gap-0.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-5",
                  actual ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {icono && (
                  // La pestaña actual lleva el ícono sobre una pastilla del color principal.
                  <span
                    aria-hidden="true"
                    className={cn("flex h-7 w-12 items-center justify-center rounded-full", actual && "bg-primary/12")}
                  >
                    {icono}
                  </span>
                )}
                {nombre}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
