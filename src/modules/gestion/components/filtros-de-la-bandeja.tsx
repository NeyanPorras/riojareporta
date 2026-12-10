"use client";

import { usePathname, useRouter } from "next/navigation";
import type { EstadoReclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import type { FiltroDeLaBandeja } from "../rules";

/**
 * Filtros por estado y categoría de la bandeja (G4), como en el wireframe: "Estado: Todos ▾" y
 * "Categoría: Todas ▾". Al elegir una opción, la guarda en la dirección (`?estado=` y `?categoria=`)
 * y la pantalla vuelve a pedir la tabla al servidor. Así el filtro sobrevive a recargar la página y
 * a volver desde la gestión de un reclamo.
 */
export function FiltrosDeLaBandeja({
  estados,
  categorias,
  filtro,
}: {
  estados: readonly EstadoReclamo[];
  categorias: { id: number; nombre: string }[];
  filtro: FiltroDeLaBandeja;
}) {
  const router = useRouter();
  const ruta = usePathname();

  function alCambiar(formulario: HTMLFormElement) {
    const parametros = new URLSearchParams();
    for (const [nombre, valor] of new FormData(formulario)) {
      // "Todos" y "Todas" no van en la dirección.
      if (typeof valor === "string" && valor !== "") parametros.set(nombre, valor);
    }
    const consulta = parametros.toString();
    // `replace`: cambiar un filtro no suma una página para "Atrás".
    router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false });
  }

  return (
    <form
      // Al volver con "Atrás", la dirección cambia y los selectores se arman de nuevo con el filtro.
      key={`${filtro.estado ?? ""}-${filtro.categoriaId ?? ""}`}
      aria-label="Filtros de la bandeja"
      className="flex flex-wrap gap-3"
      onChange={(evento) => alCambiar(evento.currentTarget)}
      onSubmit={(evento) => {
        evento.preventDefault();
        alCambiar(evento.currentTarget);
      }}
    >
      <Selector etiqueta="Estado" nombre="estado" valor={filtro.estado}>
        <option value="">Todos</option>
        {estados.map((estado) => (
          <option key={estado} value={estado}>
            {NOMBRE_DEL_ESTADO[estado]}
          </option>
        ))}
      </Selector>
      <Selector etiqueta="Categoría" nombre="categoria" valor={filtro.categoriaId}>
        <option value="">Todas</option>
        {categorias.map((categoria) => (
          <option key={categoria.id} value={categoria.id}>
            {categoria.nombre}
          </option>
        ))}
      </Selector>
    </form>
  );
}

function Selector({
  etiqueta,
  nombre,
  valor,
  children,
}: {
  etiqueta: string;
  nombre: string;
  valor: string | number | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      {etiqueta}:
      <select
        name={nombre}
        defaultValue={valor ?? ""}
        className="h-9 rounded-lg border border-input bg-background px-2 text-sm font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {children}
      </select>
    </label>
  );
}
