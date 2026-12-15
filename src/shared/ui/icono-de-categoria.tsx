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

// Las categorías las crea el administrador (G8), así que el ícono se elige por palabras del nombre.
// Una categoría que no coincide con ninguna lleva el pin.
const ICONOS_POR_PALABRA: readonly [palabras: readonly string[], icono: LucideIcon][] = [
  [["bache", "calle", "vereda", "asfalto", "pavimento"], Construction],
  [["alumbrado", "luminaria", "luz", "lampara", "farol"], Lightbulb],
  [["basur", "residuo", "limpieza", "contenedor"], Trash2],
  [["poda", "arbol", "rama", "plaza", "espacio verde"], TreeDeciduous],
  [["agua", "cloaca", "desag", "perdida", "inunda"], Droplets],
  [["semaforo", "transito", "senal", "cartel"], TrafficCone],
];

/** Sin mayúsculas ni tildes, para comparar "Árbol caído" con "arbol". */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** El ícono de una categoría, según su nombre (#231). */
export function iconoDeCategoria(nombre: string): LucideIcon {
  const normalizado = normalizar(nombre);
  const encontrado = ICONOS_POR_PALABRA.find(([palabras]) => palabras.some((palabra) => normalizado.includes(palabra)));
  return encontrado?.[1] ?? MapPin;
}

/** El ícono de una categoría. Es decoración para el lector de pantalla: el nombre va al lado. */
export function IconoDeCategoria({ nombre, className }: { nombre: string; className?: string }) {
  // `createElement` y no `<Icono />`: el componente se elige en cada render, y React pide que no se
  // declaren componentes dentro de otro.
  return createElement(iconoDeCategoria(nombre), { "aria-hidden": true, className });
}
