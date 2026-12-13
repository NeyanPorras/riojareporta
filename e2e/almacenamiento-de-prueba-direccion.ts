// Dirección del almacenamiento de fotos de prueba (`almacenamiento-de-prueba.ts`). Está aparte para que
// `playwright.config.ts` y los tests la importen sin levantar el servidor.
export const PUERTO_ALMACENAMIENTO = 9010;
export const DIRECCION_ALMACENAMIENTO = `http://127.0.0.1:${PUERTO_ALMACENAMIENTO}`;
