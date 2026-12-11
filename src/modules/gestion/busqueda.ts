// Buscador por dirección de la bandeja (G5): funciones puras que usan la pantalla, el filtro de la
// dirección y la consulta. Está aparte de `rules.ts` porque también lo usa el formulario de filtros,
// que corre en el navegador, y `rules.ts` importa el esquema de la base.

/** Lo más largo que se busca: la dirección de un reclamo tiene hasta 200 caracteres. */
export const LARGO_MAXIMO_DE_LA_BUSQUEDA = 200;

/**
 * Lo que escribió el operador en el buscador, como se usa para filtrar: sin espacios de más y
 * hasta `LARGO_MAXIMO_DE_LA_BUSQUEDA` caracteres. `undefined` si no escribió nada.
 */
export function textoDeLaBusqueda(texto: string): string | undefined {
  const limpio = texto.trim().replace(/\s+/g, " ").slice(0, LARGO_MAXIMO_DE_LA_BUSQUEDA).trimEnd();
  return limpio === "" ? undefined : limpio;
}

/**
 * Las vocales con tilde o diéresis y su versión sin ella, en el mismo orden. La consulta las cambia
 * en la dirección guardada con `translate` de PostgreSQL, y `patronDeLaBusqueda` en lo que se busca:
 * así "martin" encuentra "San Martín", y "Martín", "San Martin". La ñ no se cambia: es otra letra.
 */
export const VOCALES_CON_TILDE = "áàäâéèëêíìïîóòöôúùüû";
export const VOCALES_SIN_TILDE = "aaaaeeeeiiiioooouuuu";

/**
 * El patrón de `like` para buscar `texto` en cualquier parte de la dirección, sin distinguir
 * mayúsculas ni tildes. `%`, `_` y `\` se buscan como letras, no como comodines.
 */
export function patronDeLaBusqueda(texto: string): string {
  const sinTildes = Array.from(texto.toLowerCase(), (letra) => {
    const posicion = VOCALES_CON_TILDE.indexOf(letra);
    return posicion === -1 ? letra : VOCALES_SIN_TILDE[posicion];
  }).join("");
  return `%${sinTildes.replace(/[\\%_]/g, (comodin) => `\\${comodin}`)}%`;
}
