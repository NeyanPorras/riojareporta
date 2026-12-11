import { redirect } from "next/navigation";
import { RUTA_CATEGORIAS } from "@/modules/gestion";

// Pantalla 10, Administración: cada sección tiene su dirección. Se abre en la primera, Categorías (G8).
export default function Administracion() {
  redirect(RUTA_CATEGORIAS);
}
