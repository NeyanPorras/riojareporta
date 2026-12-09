import { redirect } from "next/navigation";
import { requerirSesion } from "@/shared/auth";
import { destinoSegunRol } from "./rules";

/**
 * Lleva al usuario que acaba de entrar a la pantalla principal de su rol (A6): el vecino al mapa;
 * el operador y el administrador, a la bandeja. Sin sesión, lo lleva al ingreso.
 * Solo corre en el servidor: el rol se lee de la base, no de lo que diga el navegador.
 *
 * Siempre termina con una redirección, que en Next.js corta lanzando un error: no llamarla dentro
 * de un `try/catch`.
 */
export async function redirigirSegunRol(): Promise<never> {
  const usuario = await requerirSesion();
  redirect(destinoSegunRol(usuario.rol));
}
