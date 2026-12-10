"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EstadoReclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import type { FiltroDeLaBandeja } from "../rules";

/**
 * Filtros por estado y categoría de la bandeja (G4), como en el wireframe: "Estado: Todos ▾" y
 * "Categoría: Todas ▾". Al elegir una opción, la guarda en la dirección (`?estado=` y `?categoria=`)
 * y la pantalla vuelve a pedir la tabla al servidor. Así el filtro sobrevive a recargar la página y
 * a volver desde la gestión de un reclamo.
 *
 * Los selectores se manejan con estado propio y no se vuelven a crear al filtrar: así el que tiene
 * el foco lo conserva, y con el teclado se puede seguir recorriendo las opciones.
 *
 * Mientras el servidor manda la tabla filtrada, al lado de los filtros dice "Cargando…": así no
 * parece que la tabla anterior ya corresponde al filtro nuevo.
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
  const [elegido, setElegido] = useState(filtro);
  const [cargando, iniciarCarga] = useTransition();

  // Si la dirección cambia por otro camino, por ejemplo con "Atrás", los selectores toman el filtro
  // nuevo. Se compara con el filtro anterior al dibujar, como recomienda React, sin `useEffect`.
  const [filtroAnterior, setFiltroAnterior] = useState(filtro);
  if (filtroAnterior.estado !== filtro.estado || filtroAnterior.categoriaId !== filtro.categoriaId) {
    setFiltroAnterior(filtro);
    setElegido(filtro);
  }

  function elegir(nuevo: FiltroDeLaBandeja) {
    setElegido(nuevo);
    const parametros = new URLSearchParams();
    // "Todos" y "Todas" no van en la dirección.
    if (nuevo.estado) parametros.set("estado", nuevo.estado);
    if (nuevo.categoriaId !== undefined) parametros.set("categoria", String(nuevo.categoriaId));
    const consulta = parametros.toString();
    // `replace`: cambiar un filtro no suma una página para "Atrás".
    iniciarCarga(() => router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false }));
  }

  return (
    <form aria-label="Filtros de la bandeja" className="flex flex-wrap gap-3" onSubmit={(evento) => evento.preventDefault()}>
      <Selector
        etiqueta="Estado"
        valor={elegido.estado ?? ""}
        alCambiar={(valor) => elegir({ ...elegido, estado: estados.find((estado) => estado === valor) })}
      >
        <option value="">Todos</option>
        {estados.map((estado) => (
          <option key={estado} value={estado}>
            {NOMBRE_DEL_ESTADO[estado]}
          </option>
        ))}
      </Selector>
      <Selector
        etiqueta="Categoría"
        valor={elegido.categoriaId === undefined ? "" : String(elegido.categoriaId)}
        alCambiar={(valor) => elegir({ ...elegido, categoriaId: valor === "" ? undefined : Number(valor) })}
      >
        <option value="">Todas</option>
        {categorias.map((categoria) => (
          <option key={categoria.id} value={categoria.id}>
            {categoria.nombre}
          </option>
        ))}
      </Selector>
      <p role="status" className="self-center text-sm text-muted-foreground">
        {cargando ? "Cargando…" : ""}
      </p>
    </form>
  );
}

function Selector({
  etiqueta,
  valor,
  alCambiar,
  children,
}: {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      {etiqueta}:
      <select
        value={valor}
        onChange={(evento) => alCambiar(evento.target.value)}
        className="h-9 rounded-lg border border-input bg-background px-2 text-sm font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {children}
      </select>
    </label>
  );
}
