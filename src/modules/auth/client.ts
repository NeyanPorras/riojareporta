// Lo que el módulo `auth` expone a los componentes del navegador ("use client") de otras partes de
// la app. `index.ts` también exporta pantallas del servidor, que usan la base y `next/headers`: un
// componente del navegador que lo importara arrastraría ese código y el build fallaría.
// Acá va solo lo que puede correr en el navegador (ver docs/arquitectura.md, sección 2).
export { PantallaDeError } from "./components/pantalla-de-error";
