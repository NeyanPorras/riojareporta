/** Un correo de la app: unos párrafos, un enlace y lo que haga falta aclarar después. */
export type Correo = {
  para: string;
  asunto: string;
  parrafos: string[];
  enlace: { texto: string; url: string };
  aclaraciones: string[];
};

function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** La versión del correo sin formato, para los programas que no muestran HTML. */
export function textoDelCorreo({ parrafos, enlace, aclaraciones }: Correo): string {
  return [...parrafos, `${enlace.texto}:\n${enlace.url}`, ...aclaraciones, "RiojaReporta"].join("\n\n");
}

/** La versión con formato. Los estilos van en cada etiqueta porque Gmail descarta las hojas de estilo. */
export function htmlDelCorreo({ parrafos, enlace, aclaraciones }: Correo): string {
  const url = escaparHtml(enlace.url);
  const parrafo = (texto: string) => `<p style="margin:0 0 16px">${escaparHtml(texto)}</p>`;
  const aclaracion = (texto: string) => `<p style="margin:0 0 12px;color:#57534e;font-size:14px">${escaparHtml(texto)}</p>`;
  return [
    '<!doctype html><html lang="es"><body style="margin:0;padding:24px;font-family:Arial,sans-serif;font-size:16px;color:#1c1917">',
    ...parrafos.map(parrafo),
    `<p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#b5482a;color:#ffffff;text-decoration:none">${escaparHtml(enlace.texto)}</a></p>`,
    ...aclaraciones.map(aclaracion),
    aclaracion(`Si el botón no funciona, copiá este enlace en el navegador: ${enlace.url}`),
    '<p style="margin:0;font-weight:bold">RiojaReporta</p></body></html>',
  ].join("\n");
}
