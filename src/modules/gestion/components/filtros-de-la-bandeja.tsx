"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { EstadoReclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { LARGO_MAXIMO_DE_LA_BUSQUEDA, textoDeLaBusqueda } from "../busqueda";
import type { FiltroDeLaBandeja } from "../rules";

// Cuánto se espera después de la última letra para buscar: así no se pide la tabla en cada tecla.
const ESPERA_AL_ESCRIBIR_MS = 300;

/**
 * Filtros por estado y categoría de la bandeja (G4), como en el wireframe: "Estado: Todos ▾" y
 * "Categoría: Todas ▾". Al elegir una opción, la guarda en la dirección (`?estado=` y `?categoria=`)
 * y la pantalla vuelve a pedir la tabla al servidor. Así el filtro sobrevive a recargar la página y
 * a volver desde la gestión de un reclamo.
 *
 * Al lado está el buscador por dirección (G5), "Buscar: dirección…". Busca mientras se escribe, un
 * momento después de la última letra, y lo guarda en `?buscar=`. Enter busca enseguida.
 *
 * Los selectores y el buscador se manejan con estado propio y no se vuelven a crear al filtrar: así
 * el que tiene el foco lo conserva, y se puede seguir eligiendo o escribiendo.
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
  // Lo que está escrito en el buscador, tal cual: con espacios, aunque todavía no se haya buscado.
  const [texto, setTexto] = useState(filtro.direccion ?? "");
  // La última búsqueda que mandó el buscador. Cuando llega su tabla, el buscador no se toca: el
  // operador puede haber seguido escribiendo mientras cargaba.
  const [enviada, setEnviada] = useState(filtro.direccion);
  const [cargando, iniciarCarga] = useTransition();
  const busquedaPendiente = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(busquedaPendiente.current), []);

  // Si la dirección cambia por otro camino, por ejemplo con "Atrás", los filtros toman el filtro
  // nuevo. Se compara con el filtro anterior al dibujar, como recomienda React, sin `useEffect`.
  // El buscador se cambia solo si la búsqueda no es la última que mandó él.
  const [filtroAnterior, setFiltroAnterior] = useState(filtro);
  if (
    filtroAnterior.estado !== filtro.estado ||
    filtroAnterior.categoriaId !== filtro.categoriaId ||
    filtroAnterior.direccion !== filtro.direccion
  ) {
    setFiltroAnterior(filtro);
    setElegido(filtro);
    if (filtro.direccion !== enviada) {
      setTexto(filtro.direccion ?? "");
      setEnviada(filtro.direccion);
    }
  }

  function filtrar(nuevo: FiltroDeLaBandeja) {
    clearTimeout(busquedaPendiente.current);
    setEnviada(nuevo.direccion);
    const parametros = new URLSearchParams();
    // "Todos", "Todas" y un buscador vacío no van en la dirección.
    if (nuevo.estado) parametros.set("estado", nuevo.estado);
    if (nuevo.categoriaId !== undefined) parametros.set("categoria", String(nuevo.categoriaId));
    if (nuevo.direccion) parametros.set("buscar", nuevo.direccion);
    const consulta = parametros.toString();
    // `replace`: cambiar un filtro no suma una página para "Atrás".
    iniciarCarga(() => router.replace(consulta ? `${ruta}?${consulta}` : ruta, { scroll: false }));
  }

  function elegir(nuevo: FiltroDeLaBandeja) {
    setElegido(nuevo);
    filtrar({ ...nuevo, direccion: textoDeLaBusqueda(texto) });
  }

  function escribir(valor: string) {
    setTexto(valor);
    clearTimeout(busquedaPendiente.current);
    const direccion = textoDeLaBusqueda(valor);
    // Un espacio de más no cambia lo que se busca: no hace falta volver a pedir la tabla. Se compara
    // con la última búsqueda enviada, no con la de la dirección, que puede no haber llegado todavía.
    if (direccion === enviada) return;
    busquedaPendiente.current = setTimeout(() => filtrar({ ...elegido, direccion }), ESPERA_AL_ESCRIBIR_MS);
  }

  return (
    <form
      aria-label="Filtros de la bandeja"
      className="flex flex-wrap gap-3"
      onSubmit={(evento) => {
        // Enter en el buscador busca enseguida, sin esperar.
        evento.preventDefault();
        filtrar({ ...elegido, direccion: textoDeLaBusqueda(texto) });
      }}
    >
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
      <label className="flex items-center gap-2 text-sm font-medium">
        Buscar:
        <input
          type="search"
          aria-label="Buscar por dirección"
          placeholder="dirección…"
          maxLength={LARGO_MAXIMO_DE_LA_BUSQUEDA}
          value={texto}
          onChange={(evento) => escribir(evento.target.value)}
          className="h-9 w-52 rounded-lg border border-input bg-background px-2 text-sm font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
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
