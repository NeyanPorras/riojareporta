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
 * Las letras que se cambian para buscar, y cómo quedan, en el mismo orden: las vocales con tilde o
 * diéresis pasan a la vocal sin tilde. La consulta las cambia en la dirección guardada, con
 * `translate` después de `lower`, y `patronDeLaBusqueda` en lo que se busca: así "martin" encuentra
 * "San Martín", y "Martín", "SAN MARTIN". La ñ no se cambia, porque es otra letra.
 *
 * Están también las mayúsculas, y la Ñ pasa a ñ: `lower` de PostgreSQL pasa a minúscula las letras
 * con tilde según el `LC_CTYPE` de la base, y con `C` las deja como están ("MARTÍN" queda "martÍn").
 */
export const LETRAS_A_CAMBIAR = "áàäâéèëêíìïîóòöôúùüûÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑ";
export const LETRAS_CAMBIADAS = "aaaaeeeeiiiioooouuuuaaaaeeeeiiiioooouuuuñ";

/**
 * El patrón de `like` para buscar `texto` en cualquier parte de la dirección, sin distinguir
 * mayúsculas ni tildes. `%`, `_` y `\` se buscan como letras, no como comodines.
 */
export function patronDeLaBusqueda(texto: string): string {
  const sinTildes = Array.from(texto.toLowerCase(), (letra) => {
    const posicion = LETRAS_A_CAMBIAR.indexOf(letra);
    return posicion === -1 ? letra : LETRAS_CAMBIADAS[posicion];
  }).join("");
  return `%${sinTildes.replace(/[\\%_]/g, (comodin) => `\\${comodin}`)}%`;
}
