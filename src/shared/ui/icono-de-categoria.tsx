import {
  Construction,
  Droplets,
  Lightbulb,
  MapPin,
  TrafficCone,
  Trash2,
  TreeDeciduous,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";

// Las categorías las crea el administrador (G8), así que el ícono se elige por las palabras del nombre:
// una palabra cuenta si empieza con alguna de estas, así "basur" vale para "Basural" y "Basura". Se
// mira palabra por palabra, en orden, así "Árbol caído en la calle" lleva el árbol y no el bache. Una
// categoría sin ninguna lleva el pin.
const ICONOS_POR_PALABRA: readonly [comienzos: readonly string[], icono: LucideIcon][] = [
  [["bache", "calle", "vereda", "asfalto", "pavimento"], Construction],
  [["alumbrado", "luminaria", "luz", "lampara", "farol"], Lightbulb],
  [["basur", "residuo", "limpieza", "contenedor"], Trash2],
  [["poda", "arbol", "rama"], TreeDeciduous],
  [["agua", "cloaca", "desague", "inunda"], Droplets],
  [["semaforo", "transito", "senal", "cartel"], TrafficCone],
];

/** Las palabras del nombre, sin mayúsculas ni tildes, para comparar "Árbol" con "arbol". */
function palabras(texto: string): string[] {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** El ícono de una categoría, según su nombre (#231). */
export function iconoDeCategoria(nombre: string): LucideIcon {
  for (const palabra of palabras(nombre)) {
    const encontrado = ICONOS_POR_PALABRA.find(([comienzos]) => comienzos.some((comienzo) => palabra.startsWith(comienzo)));
    if (encontrado) return encontrado[1];
  }
  return MapPin;
}

/** El ícono de una categoría. Es decoración para el lector de pantalla: el nombre va al lado. */
export function IconoDeCategoria({ nombre, className }: { nombre: string; className?: string }) {
  // `createElement` y no `<Icono />`: el componente se elige en cada render, y React pide que no se
  // declaren componentes dentro de otro.
  return createElement(iconoDeCategoria(nombre), { "aria-hidden": true, className });
}
