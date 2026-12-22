// Reglas de negocio del módulo `gestion`: funciones puras, sin base de datos ni pantalla.
import { ESTADOS_RECLAMO, type EstadoReclamo, type Rol } from "@/shared/db/schema";
import { fechaYHoraDelHistorial } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { textoDeLaBusqueda } from "./busqueda";

/**
 * Cambios de estado que puede hacer un operador desde la gestión del reclamo (pantalla 9).
 * - Recibido puede pasar a En proceso, o directamente a Resuelto (un arreglo rápido) o a Rechazado.
 * - En proceso puede pasar a Resuelto o a Rechazado (por ejemplo, si al inspeccionarlo no corresponde).
 * - Resuelto, Rechazado y Anulado son finales: no se reabren. Si el problema vuelve, se hace otro reclamo.
 *
 * Anular no está acá: lo hace el vecino, solo en Recibido, con `puedeAnular` (R2).
 */
const TRANSICIONES: Record<EstadoReclamo, readonly EstadoReclamo[]> = {
  recibido: ["en_proceso", "resuelto", "rechazado"],
  en_proceso: ["resuelto", "rechazado"],
  resuelto: [],
  rechazado: [],
  anulado: [],
};

/**
 * Indica si un operador puede pasar un reclamo de `desde` a `hacia`. Dejar el mismo estado
 * no es un cambio, así que da `false`. La acción que cambia el estado (G7) la usa para
 * rechazar un cambio no permitido; que el operador sea del área del reclamo lo controla esa acción.
 */
export function puedeCambiarEstado(desde: EstadoReclamo, hacia: EstadoReclamo): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/**
 * Estados a los que un operador puede pasar un reclamo que está en `desde`, en el orden de
 * `ESTADOS_RECLAMO`. Son las opciones de la pantalla 9; si está vacía, el estado es final.
 */
export function estadosSiguientes(desde: EstadoReclamo): EstadoReclamo[] {
  return ESTADOS_RECLAMO.filter((hacia) => puedeCambiarEstado(desde, hacia));
}

/** Largo máximo de la observación de un cambio de estado (G7). */
export const LARGO_MAXIMO_DE_LA_OBSERVACION = 500;

/**
 * Estados a los que solo se pasa con una observación (#134). Rechazado la exige, para que el vecino
 * sepa por qué: así puede decidir si vuelve a cargar el reclamo. En los demás es opcional.
 */
const ESTADOS_CON_OBSERVACION_OBLIGATORIA: readonly EstadoReclamo[] = ["rechazado"];

/** Lo que dice la pantalla 9 en lugar del formulario "Cambiar estado" cuando el estado es final. */
export function avisoDeEstadoFinal(estado: EstadoReclamo): string {
  return `Este reclamo ya está ${NOMBRE_DEL_ESTADO[estado]}: su estado no se puede cambiar.`;
}

/** Lo que llega del formulario "Cambiar estado" de la pantalla 9. */
export type DatosDelCambio = { estado: unknown; observacion: unknown };

/** El mensaje de cada campo del formulario "Cambiar estado" que no está bien. */
export type ErroresDelCambio = { estado?: string; observacion?: string };

export type CambioValidado =
  | { ok: true; hacia: EstadoReclamo; observacion: string | null }
  | { ok: false; errores: ErroresDelCambio };

/**
 * Revisa un cambio de estado pedido desde la pantalla 9 (G7), para un reclamo que está en `desde`:
 * - el nuevo estado tiene que ser uno de `estadosSiguientes(desde)`;
 * - la observación es opcional, salvo para Rechazado, y tiene hasta `LARGO_MAXIMO_DE_LA_OBSERVACION`
 *   caracteres. Se guarda sin espacios al principio ni al final, o `null` si queda vacía.
 * Que quien lo pide sea del área del reclamo lo controla la acción `cambiarEstado`.
 */
export function validarCambioDeEstado(desde: EstadoReclamo, datos: DatosDelCambio): CambioValidado {
  const errores: ErroresDelCambio = {};
  const opciones = estadosSiguientes(desde);
  const hacia = opciones.find((estado) => estado === datos.estado);
  if (opciones.length === 0) {
    errores.estado = avisoDeEstadoFinal(desde);
  } else if (!hacia) {
    errores.estado = "Elegí uno de los estados de la lista.";
  }

  const observacion = typeof datos.observacion === "string" ? datos.observacion.trim() : "";
  if (observacion.length > LARGO_MAXIMO_DE_LA_OBSERVACION) {
    errores.observacion = `La observación puede tener hasta ${LARGO_MAXIMO_DE_LA_OBSERVACION} caracteres.`;
  } else if (hacia && !observacion && ESTADOS_CON_OBSERVACION_OBLIGATORIA.includes(hacia)) {
    errores.observacion = "Para rechazar el reclamo, escribí el motivo.";
  }

  if (!hacia || errores.estado || errores.observacion) return { ok: false, errores };
  return { ok: true, hacia, observacion: observacion || null };
}

/** Dirección de la pantalla 9, Gestión de reclamo (G6). */
export function direccionDeLaGestion(id: number): string {
  return `/bandeja/${id}`;
}

/** Un registro del historial de estados de un reclamo, como lo muestra la gestión (G6). */
export type EntradaDelHistorial = {
  /** `null` en el primer registro, el de cuando el vecino hizo el reclamo. */
  estadoAnterior: EstadoReclamo | null;
  estadoNuevo: EstadoReclamo;
  observacion: string | null;
  creadoEn: Date;
  /** Quién hizo el cambio. */
  quien: { nombre: string; rol: Rol };
};

/**
 * Una línea del historial, como en el wireframe: "En proceso · 13/03/2026 09:12 · operador
 * J. Pérez · "Se asignó cuadrilla"". El primer registro, el de cuando se hizo el reclamo, no
 * nombra al vecino: la gestión no muestra quién reclamó.
 */
export function lineaDelHistorial(entrada: EntradaDelHistorial): string {
  const partes = [NOMBRE_DEL_ESTADO[entrada.estadoNuevo], fechaYHoraDelHistorial(entrada.creadoEn)];
  if (entrada.estadoAnterior !== null) partes.push(`${entrada.quien.rol} ${entrada.quien.nombre}`);
  const observacion = entrada.observacion?.trim();
  if (observacion) partes.push(`"${observacion}"`);
  return partes.join(" · ");
}

/** La cantidad de adhesiones del encabezado de la gestión: "12 adhesiones". */
export function textoDeAdhesionesDeLaGestion(cantidad: number): string {
  if (cantidad === 0) return "Sin adhesiones";
  return cantidad === 1 ? "1 adhesión" : `${cantidad} adhesiones`;
}

/** Los estados por los que se filtra la bandeja (G4): todos menos anulado, que nunca aparece en ella. */
export const ESTADOS_DE_LA_BANDEJA: readonly EstadoDeLaBandeja[] = ESTADOS_RECLAMO.filter(
  (estado): estado is EstadoDeLaBandeja => estado !== "anulado",
);

/** Un estado que puede tener un reclamo de la bandeja: todos menos Anulado. */
export type EstadoDeLaBandeja = Exclude<EstadoReclamo, "anulado">;

/**
 * Lo que el operador eligió en los filtros de la bandeja: el estado y la categoría (G4), y parte de
 * la dirección del reclamo (G5). Sin un campo, no se filtra por él.
 */
export type FiltroDeLaBandeja = { estado?: EstadoReclamo; categoriaId?: number; direccion?: string };

/**
 * Los filtros de la bandeja, leídos de los parámetros `?estado=`, `?categoria=` y `?buscar=` de la
 * dirección. Solo vale un estado de `ESTADOS_DE_LA_BANDEJA` y el número de una de las `categorias`
 * de la bandeja. Cualquier otro valor, por ejemplo una categoría de otra área, se ignora: así una
 * dirección vieja o mal escrita no deja la tabla vacía. Lo buscado queda sin espacios de más
 * (`textoDeLaBusqueda`).
 */
export function filtroDeLaBandeja(
  parametros: { estado?: string | string[]; categoria?: string | string[]; buscar?: string | string[] },
  categorias: readonly { id: number }[],
): FiltroDeLaBandeja {
  const primero = (valor: string | string[] | undefined) => (Array.isArray(valor) ? valor[0] : valor);
  const filtro: FiltroDeLaBandeja = {};

  const estado = ESTADOS_DE_LA_BANDEJA.find((e) => e === primero(parametros.estado));
  if (estado) filtro.estado = estado;

  const categoria = primero(parametros.categoria);
  if (categoria !== undefined && /^\d+$/.test(categoria) && categorias.some((c) => c.id === Number(categoria))) {
    filtro.categoriaId = Number(categoria);
  }

  const direccion = textoDeLaBusqueda(primero(parametros.buscar) ?? "");
  if (direccion) filtro.direccion = direccion;
  return filtro;
}

/**
 * La dirección de la bandeja con sus filtros, al revés que `filtroDeLaBandeja`. "Todos", "Todas" y
 * un buscador vacío no van en la dirección. La usan los filtros (G4, G5) y los totales por estado (#232).
 */
export function direccionDeLaBandeja(filtro: FiltroDeLaBandeja): string {
  const parametros = new URLSearchParams();
  if (filtro.estado) parametros.set("estado", filtro.estado);
  if (filtro.categoriaId !== undefined) parametros.set("categoria", String(filtro.categoriaId));
  if (filtro.direccion) parametros.set("buscar", filtro.direccion);
  const consulta = parametros.toString();
  return consulta ? `/bandeja?${consulta}` : "/bandeja";
}

/** Lo que dice la bandeja cuando la tabla queda vacía: sin filtros, que no hay reclamos; con filtros, que no hay con esos. */
export function avisoDeBandejaVacia(filtro: FiltroDeLaBandeja): string {
  return filtro.estado === undefined && filtro.categoriaId === undefined && filtro.direccion === undefined
    ? "No hay reclamos en la bandeja."
    : "No hay reclamos con estos filtros.";
}

/** Largo máximo del nombre de una categoría: entra en un botón del paso 1 del nuevo reclamo. */
export const LARGO_MAXIMO_DEL_NOMBRE = 40;

/** Lo que escribió el administrador en el formulario de una categoría (G8), tal como llega. */
export type DatosDeCategoria = { nombre: unknown; areaId: unknown };

export type ErroresDeCategoria = { nombre?: string; areaId?: string };

export type CategoriaValidada =
  | { ok: true; nombre: string; areaId: number }
  | { ok: false; errores: ErroresDeCategoria };

/**
 * Revisa el formulario de alta o edición de una categoría (pantalla 10, G8). El nombre se guarda
 * sin espacios de más, y el área tiene que ser un número de área. Que el área exista y esté activa,
 * y que no haya otra categoría con el mismo nombre, lo controla la acción contra la base.
 */
export function validarCategoria({ nombre, areaId }: DatosDeCategoria): CategoriaValidada {
  const errores: ErroresDeCategoria = {};
  const nombreLimpio = nombreSinEspaciosDeMas(nombre);
  if (!nombreLimpio) errores.nombre = "Escribí el nombre de la categoría.";
  else if (nombreLimpio.length > LARGO_MAXIMO_DEL_NOMBRE)
    errores.nombre = `El nombre puede tener hasta ${LARGO_MAXIMO_DEL_NOMBRE} caracteres.`;

  const area = numeroDeArea(areaId);
  if (area === null) errores.areaId = "Elegí el área que atiende la categoría.";

  if (errores.nombre || area === null) return { ok: false, errores };
  return { ok: true, nombre: nombreLimpio, areaId: area };
}

/** Dirección de la sección Categorías de la pantalla 10, Administración. */
export const RUTA_CATEGORIAS = "/administracion/categorias";

/** Largo máximo del nombre de un área: entra en el encabezado de la bandeja del operador. */
export const LARGO_MAXIMO_DEL_NOMBRE_DE_AREA = 60;

export type ErroresDeArea = { nombre?: string };

export type AreaValidada = { ok: true; nombre: string } | { ok: false; errores: ErroresDeArea };

/**
 * Revisa el formulario de alta o edición de un área (pantalla 10, G9): el nombre se guarda sin
 * espacios de más. Que no haya otra área con el mismo nombre lo controla la acción contra la base.
 */
export function validarArea({ nombre }: { nombre: unknown }): AreaValidada {
  const nombreLimpio = nombreSinEspaciosDeMas(nombre);
  if (!nombreLimpio) return { ok: false, errores: { nombre: "Escribí el nombre del área." } };
  if (nombreLimpio.length > LARGO_MAXIMO_DEL_NOMBRE_DE_AREA) {
    return {
      ok: false,
      errores: { nombre: `El nombre puede tener hasta ${LARGO_MAXIMO_DEL_NOMBRE_DE_AREA} caracteres.` },
    };
  }
  return { ok: true, nombre: nombreLimpio };
}

/** Dirección de la sección Áreas de la pantalla 10, Administración. */
export const RUTA_AREAS = "/administracion/areas";

/** Dirección de la sección Operadores de la pantalla 10, Administración. */
export const RUTA_OPERADORES = "/administracion/operadores";

export type ErroresDeOperador = { correo?: string; areaId?: string };

export type AltaDeOperadorValidada =
  | { ok: true; correo: string; areaId: number }
  | { ok: false; errores: ErroresDeOperador };

const ELEGI_EL_AREA_DEL_OPERADOR = "Elegí el área del operador.";

/**
 * Revisa el formulario de alta de un operador (pantalla 10, G10): el correo de un usuario ya
 * registrado y el área que va a atender. El correo se compara sin espacios y en minúsculas, como lo
 * guarda Better Auth. Que exista un usuario con ese correo, que sea vecino y que el área esté activa
 * lo controla la acción contra la base.
 */
export function validarAltaDeOperador({ correo, areaId }: { correo: unknown; areaId: unknown }): AltaDeOperadorValidada {
  const errores: ErroresDeOperador = {};
  const correoLimpio = typeof correo === "string" ? correo.trim().toLowerCase() : "";
  if (!correoLimpio) errores.correo = "Escribí el correo con el que se registró el usuario.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio))
    errores.correo = "Escribí un correo válido, como nombre@ejemplo.com.";

  const area = numeroDeArea(areaId);
  if (area === null) errores.areaId = ELEGI_EL_AREA_DEL_OPERADOR;

  if (errores.correo || area === null) return { ok: false, errores };
  return { ok: true, correo: correoLimpio, areaId: area };
}

/** Revisa el formulario de edición de un operador (G10): solo se le cambia el área. */
export function validarAreaDeOperador({
  areaId,
}: {
  areaId: unknown;
}): { ok: true; areaId: number } | { ok: false; errores: ErroresDeOperador } {
  const area = numeroDeArea(areaId);
  return area === null ? { ok: false, errores: { areaId: ELEGI_EL_AREA_DEL_OPERADOR } } : { ok: true, areaId: area };
}

// Hasta 9 cifras: así siempre entra en la columna `integer` de la base.
function numeroDeArea(areaId: unknown): number | null {
  return typeof areaId === "string" && /^[1-9]\d{0,8}$/.test(areaId) ? Number(areaId) : null;
}

function nombreSinEspaciosDeMas(nombre: unknown): string {
  return typeof nombre === "string" ? nombre.trim().replace(/\s+/g, " ") : "";
}
