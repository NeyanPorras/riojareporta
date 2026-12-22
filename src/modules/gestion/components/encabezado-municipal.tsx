import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/shared/ui/button";

/** Un enlace de la barra del panel, por ejemplo "Administración". */
export type EnlaceDelPanel = { nombre: string; href: string };

/**
 * La barra de arriba del panel municipal (bandeja, gestión y administración) con la marca de
 * RiojaReporta (#232) y, a la derecha, los enlaces que la pantalla le pasa. No es el título de la
 * pantalla: cada una tiene su propio `h1`. En un celular los enlaces bajan a un segundo renglón si no
 * entran: "Perfil" es el camino para cerrar la sesión y no puede quedar fuera de la pantalla (#227).
 */
export function EncabezadoMunicipal({ enlaces = [] }: { enlaces?: readonly EnlaceDelPanel[] }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 px-6 py-3">
        <Image src="/icon.svg" alt="" width={32} height={32} priority />
        <p className="font-heading text-lg font-bold tracking-tight">
          Rioja<span className="text-primary">Reporta</span>
        </p>
        <span className="rounded-full bg-olivo/12 px-2.5 py-0.5 text-xs font-medium text-olivo-oscuro">Panel municipal</span>
        {enlaces.length > 0 && (
          <nav aria-label="Panel municipal" className="ml-auto flex gap-1">
            {enlaces.map(({ nombre, href }) => (
              <Link key={href} href={href} className={buttonVariants({ variant: "ghost" })}>
                {nombre}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
