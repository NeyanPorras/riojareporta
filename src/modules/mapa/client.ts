// Lo que el módulo `mapa` expone a los componentes del navegador ("use client") de otros módulos.
// `index.ts` también exporta consultas y pantallas del servidor, que usan la base y `next/headers`:
// un componente del navegador que lo importara arrastraría ese código y el build fallaría.
// Acá va solo lo que puede correr en el navegador (ver docs/arquitectura.md, sección 2).
export { AvisoReclamoCercano } from "./components/aviso-reclamo-cercano";
