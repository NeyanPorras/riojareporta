// Validación de los datos que llegan de los formularios del módulo `reclamos` (docs/arquitectura.md).
// Comprueba la forma de los datos; las reglas de negocio (por ejemplo, las fotos) están en `rules.ts`.
import { z } from "zod";
import { MAX_FOTOS } from "./rules";

/** Largo máximo de la descripción de un reclamo, en caracteres. */
export const LARGO_MAXIMO_DESCRIPCION = 1000;

/** Largo máximo de la dirección de un reclamo, en caracteres. */
export const LARGO_MAXIMO_DIRECCION = 200;

/**
 * Tope de enlaces de fotos que se aceptan antes de mirarlos. Es solo un freno para no consultar el
 * almacenamiento por una lista enorme: la cantidad válida (de 1 a 3) la controla `validarFotos`.
 */
const TOPE_DE_ENLACES = 10;

const SIN_CATEGORIA = "Elegí una categoría.";
const SIN_UBICACION = "Marcá en el mapa dónde está el problema.";

// Una coordenada GPS entre `-limite` y `limite` grados.
const coordenada = (limite: number) =>
  z.number({ error: SIN_UBICACION }).min(-limite, { error: SIN_UBICACION }).max(limite, { error: SIN_UBICACION });

// Un texto opcional: los espacios de los costados no cuentan, y uno vacío es como no haberlo escrito.
const textoOpcional = (largoMaximo: number, mensaje: string) =>
  z
    .string()
    .trim()
    .max(largoMaximo, { error: mensaje })
    .optional()
    .transform((texto) => texto || undefined);

/** Lo que el vecino envía al confirmar un reclamo nuevo (pantalla 4, paso 5). */
export const esquemaNuevoReclamo = z.object({
  categoriaId: z.number({ error: SIN_CATEGORIA }).int({ error: SIN_CATEGORIA }).positive({ error: SIN_CATEGORIA }),
  // Los enlaces que devolvió `pedirUrlDeSubidaDeFoto`, en el orden en que el vecino eligió las fotos.
  fotos: z.array(z.string(), { error: "Agregá al menos una foto del problema." }).max(TOPE_DE_ENLACES, {
    error: `Podés subir como máximo ${MAX_FOTOS} fotos.`,
  }),
  ubicacion: z.object({ latitud: coordenada(90), longitud: coordenada(180) }, { error: SIN_UBICACION }),
  descripcion: textoOpcional(
    LARGO_MAXIMO_DESCRIPCION,
    `La descripción puede tener como máximo ${LARGO_MAXIMO_DESCRIPCION.toLocaleString("es-AR")} caracteres.`,
  ),
  direccion: textoOpcional(
    LARGO_MAXIMO_DIRECCION,
    `La dirección puede tener como máximo ${LARGO_MAXIMO_DIRECCION} caracteres.`,
  ),
});

/** Los datos de un reclamo nuevo tal como los manda la pantalla. */
export type DatosNuevoReclamo = z.input<typeof esquemaNuevoReclamo>;

/** Ubicación de un reclamo, como la elige el vecino en el paso 3 del nuevo reclamo (R7). */
export type UbicacionDelReclamo = DatosNuevoReclamo["ubicacion"];
