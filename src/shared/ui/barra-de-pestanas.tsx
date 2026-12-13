"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./utils";

/** Una pestaña de la barra: su nombre y la pantalla a la que lleva. */
export type Pestana = { nombre: string; href: string };

/**
 * Barra de pestañas de abajo (docs/wireframes, pantallas 2, 5 y 7). Cada pestaña es un enlace, y la
 * de la pantalla actual se ve marcada y tiene `aria-current="page"`, así un lector de pantalla dice
 * dónde está. Va dentro de un `<nav>` con nombre, para distinguirlo de otras navegaciones.
 */
export function BarraDePestanas({ pestanas, etiqueta }: { pestanas: readonly Pestana[]; etiqueta: string }) {
  const ruta = usePathname();
  return (
    <nav aria-label={etiqueta} className="border-t bg-background">
      <ul className="mx-auto flex max-w-md">
        {pestanas.map(({ nombre, href }) => {
          const actual = ruta === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={cn(
                  "flex h-14 items-center justify-center text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  actual ? "font-semibold text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {nombre}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
