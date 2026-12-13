import { redirect } from "next/navigation";
import { requerirSesion, type UsuarioConSesion } from "@/shared/auth";
import type { Rol } from "@/shared/db/schema";
import { destinoDespuesDeEntrar, destinoSegunRol } from "./rules";

/**
 * Lleva al usuario que acaba de entrar a la pantalla principal de su rol (A6): el vecino al mapa;
 * el operador y el administrador, a la bandeja. Si el vecino vino desde el detalle de un reclamo,
 * vuelve ahí (`volver`, #157). Sin sesión, lo lleva al ingreso.
 * Solo corre en el servidor: el rol se lee de la base, no de lo que diga el navegador.
 *
 * Siempre termina con una redirección, que en Next.js corta lanzando un error: no llamarla dentro
 * de un `try/catch`.
 */
export async function redirigirSegunRol(volver?: string | string[]): Promise<never> {
  const usuario = await requerirSesion();
  redirect(destinoDespuesDeEntrar(usuario.rol, volver));
}

/**
 * Para las pantallas protegidas por rol: devuelve el usuario si tiene alguno de los roles
 * indicados; si no, lo lleva a la pantalla principal de su rol, en lugar de mostrarle un error.
 * Sin sesión, lo lleva al ingreso. Las Server Actions siguen usando `requerirRol`, que corta la
 * acción con `AccesoDenegado` (ver docs/arquitectura.md, sección 5).
 *
 * Como `requerirRol`, cada pantalla lista todos los roles que la pueden abrir, y no se llama
 * dentro de un `try/catch`, porque el `catch` se tragaría la redirección.
 */
export async function requerirRolEnPantalla(...roles: [Rol, ...Rol[]]): Promise<UsuarioConSesion> {
  const usuario = await requerirSesion();
  if (!roles.some((rol) => rol === usuario.rol)) redirect(destinoSegunRol(usuario.rol));
  return usuario;
}
