// Reglas de negocio del módulo `mapa`: funciones puras, sin base de datos ni pantalla.

import { MAYOR_ID } from "@/shared/db/id";
import type { EstadoReclamo, Rol } from "@/shared/db/schema";
import type { MarcadorDelMapa } from "@/shared/ui/mapa";
import { COLOR_DEL_ESTADO } from "@/shared/ui/estado-del-reclamo";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import type { ReclamoDelMapa } from "./queries";

// Los nombres de los estados están en `shared`, porque también los usa la gestión. Se siguen
// exportando desde acá para no cambiar lo que ya importa el módulo.
export { NOMBRE_DEL_ESTADO };

/** Dirección de la pantalla 3, Detalle de reclamo (M5). */
export function direccionDelDetalle(id: number): string {
  return `/reclamos/${id}`;
}

// El número más grande que entra en una columna `integer` de PostgreSQL, como el id de un reclamo.
// Es común a todos los ids (`shared/db/id.ts`); se reexporta para el esquema de este módulo.
export { MAYOR_ID };

/**
 * El número de reclamo de la dirección del detalle (`/reclamos/12`), o `undefined` si no es un
 * número de reclamo posible. Así una dirección mal escrita muestra "no encontrado" en lugar de
 * un error de la base. La gestión (`/bandeja/12`, G6) lo usa igual.
 */
export function idDelDetalle(valor: string): number | undefined {
  if (!/^\d+$/.test(valor)) return undefined;
  const id = Number(valor);
  return id >= 1 && id <= MAYOR_ID ? id : undefined;
}

/** La cantidad de adhesiones como se lee en el detalle: "3 vecinos adhirieron". */
export function textoDeAdhesiones(cantidad: number): string {
  if (cantidad === 0) return "Todavía nadie adhirió";
  return cantidad === 1 ? "1 vecino adhirió" : `${cantidad} vecinos adhirieron`;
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
    color: COLOR_DEL_ESTADO[reclamo.estado],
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
export const ESTADOS_QUE_ACEPTAN_ADHESION: readonly EstadoReclamo[] = ["recibido", "en_proceso"];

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

/** Lo que muestra el detalle de un reclamo en el lugar del botón "Yo también" (M7). */
export type BotonDeAdhesion =
  | { tipo: "adherir"; adherido: boolean }
  | { tipo: "aviso"; mensaje: string }
  | { tipo: "ingresar" }
  | { tipo: "ninguno" };

/**
 * Quién mira el detalle, si tiene sesión: su rol y su relación con el reclamo. El rol puede faltar
 * si el usuario no tiene ninguno: entonces no ve el botón.
 */
export type VisitanteDelDetalle = { rol?: Rol | null; esAutor: boolean; yaAdhirio: boolean };

/**
 * Qué muestra el detalle en el lugar del botón "Yo también", según quién lo mira (M7). Sigue la
 * regla de `motivoParaNoAdherir`, la misma que aplica la acción `adherirAReclamo`:
 * - el vecino que puede adherir ve el botón; el que ya adhirió lo ve marcado;
 * - quien hizo el reclamo ve por qué no puede adherir;
 * - sin sesión, se invita a ingresar, pero solo si el reclamo acepta adhesiones;
 * - en un reclamo que ya no acepta adhesiones, y para el personal de la Municipalidad, no hay botón.
 */
export function botonDeAdhesion(estado: EstadoReclamo, visitante: VisitanteDelDetalle | undefined): BotonDeAdhesion {
  if (!visitante) return ESTADOS_QUE_ACEPTAN_ADHESION.includes(estado) ? { tipo: "ingresar" } : { tipo: "ninguno" };
  if (visitante.rol !== "vecino") return { tipo: "ninguno" };
  const motivo = motivoParaNoAdherir({ estado, esAutor: visitante.esAutor, yaAdhirio: visitante.yaAdhirio });
  if (motivo === undefined) return { tipo: "adherir", adherido: false };
  if (visitante.yaAdhirio) return { tipo: "adherir", adherido: true };
  if (visitante.esAutor && ESTADOS_QUE_ACEPTAN_ADHESION.includes(estado)) return { tipo: "aviso", mensaje: motivo };
  return { tipo: "ninguno" };
}

/**
 * El texto del aviso de reclamo cercano (M9, docs/wireframes 4c): "Ya hay un reclamo de bache a
 * 25 m.". La distancia va en metros enteros; a menos de un metro, dice que está en el mismo lugar.
 */
export function textoDelAvisoCercano(categoria: string, distancia: number): string {
  const metros = Math.round(distancia);
  const donde = metros < 1 ? "en el mismo lugar" : `a ${metros} m`;
  return `Ya hay un reclamo de ${categoria.toLowerCase()} ${donde}.`;
}
