// Reglas de negocio del módulo `mapa`: funciones puras, sin base de datos ni pantalla.

import type { EstadoReclamo } from "@/shared/db/schema";
import type { MarcadorDelMapa } from "@/shared/ui/mapa";
import type { ReclamoDelMapa } from "./queries";

/** Cómo se muestra cada estado al vecino. */
export const NOMBRE_DEL_ESTADO: Record<EstadoReclamo, string> = {
  recibido: "Recibido",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  rechazado: "Rechazado",
  anulado: "Anulado",
};

/** Dirección de la pantalla 3, Detalle de reclamo (M5). */
export function direccionDelDetalle(id: number): string {
  return `/reclamos/${id}`;
}

/**
 * El pin de un reclamo en el mapa: su ubicación, la etiqueta que lee un lector de pantalla
 * (por ejemplo, "Reclamo 12: Bache, En proceso") y el detalle que abre al tocarlo.
 */
export function marcadorDeReclamo(reclamo: ReclamoDelMapa): MarcadorDelMapa {
  return {
    id: reclamo.id,
    posicion: [reclamo.ubicacion.x, reclamo.ubicacion.y],
    etiqueta: `Reclamo ${reclamo.id}: ${reclamo.categoria}, ${NOMBRE_DEL_ESTADO[reclamo.estado]}`,
    href: direccionDelDetalle(reclamo.id),
  };
}

/**
 * La categoría por la que se filtra el mapa (M4), leída del parámetro `?categoria=` de la dirección.
 * Solo vale el número de una de las categorías del filtro: cualquier otro valor muestra todos los
 * reclamos, así una dirección vieja o mal escrita no deja el mapa vacío.
 */
export function categoriaDelFiltro(
  valor: string | string[] | undefined,
  categorias: readonly { id: number }[],
): number | undefined {
  const texto = Array.isArray(valor) ? valor[0] : valor;
  if (texto === undefined || !/^\d+$/.test(texto)) return undefined;
  const id = Number(texto);
  return categorias.some((categoria) => categoria.id === id) ? id : undefined;
}

/** Dirección del mapa filtrado por una categoría, o con todos los reclamos si no se elige ninguna. */
export function direccionDelFiltro(categoriaId: number | undefined): string {
  return categoriaId === undefined ? "/" : `/?categoria=${categoriaId}`;
}

/**
 * Aviso que se muestra sobre el mapa cuando no hay ningún pin, para que el vecino sepa que no hay
 * reclamos y no piense que el mapa no cargó. `categoria` es el nombre de la categoría elegida en
 * el filtro, si hay una.
 */
export function avisoSinReclamos(categoria: string | undefined): string {
  return categoria === undefined ? "Todavía no hay reclamos." : `No hay reclamos de ${categoria}.`;
}

/** Mensaje para el vecino que intenta adherir de nuevo a un reclamo. */
export const YA_ADHERISTE = "Ya adheriste a este reclamo.";

/** Los estados en los que un reclamo acepta adhesiones: los que la Municipalidad todavía atiende. */
const ESTADOS_QUE_ACEPTAN_ADHESION: readonly EstadoReclamo[] = ["recibido", "en_proceso"];

/** Lo que hace falta saber de un reclamo y de un vecino para decidir si puede adherir (M6). */
export type SituacionDeAdhesion = {
  estado: EstadoReclamo;
  /** Si el vecino es quien hizo el reclamo. */
  esAutor: boolean;
  /** Si el vecino ya adhirió a este reclamo. */
  yaAdhirio: boolean;
};

/**
 * Por qué un vecino no puede adherir a un reclamo, o `undefined` si puede ("Yo también").
 * - Cada vecino adhiere una sola vez a cada reclamo.
 * - No adhiere a su propio reclamo: ya cuenta como quien lo hizo.
 * - Solo adhiere a reclamos recibidos o en proceso: en uno resuelto, rechazado o anulado, la
 *   adhesión ya no ayuda a priorizar.
 */
export function motivoParaNoAdherir(situacion: SituacionDeAdhesion): string | undefined {
  if (situacion.yaAdhirio) return YA_ADHERISTE;
  if (situacion.esAutor) return "No podés adherir a tu propio reclamo.";
  if (!ESTADOS_QUE_ACEPTAN_ADHESION.includes(situacion.estado)) {
    return "Solo se puede adherir a un reclamo recibido o en proceso.";
  }
  return undefined;
}
