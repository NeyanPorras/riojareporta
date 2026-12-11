import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Rol } from "@/shared/db/schema";
import { auth } from "./index";

// Controles de acceso que usan todos los módulos (docs/arquitectura.md, sección 5).
// Cada Server Action y cada página protegida los llama en el servidor: ocultar un botón no alcanza.
// No llamarlos dentro de un `try/catch`: `redirect()` corta lanzando un error, y el `catch` se lo
// tragaría, así que la acción seguiría sin sesión.

/** Ruta de la pantalla de ingreso (A4). Quien no tiene sesión termina ahí. */
export const RUTA_INGRESO = "/ingreso";

/** El usuario con sesión, con su rol y su área. */
export type UsuarioConSesion = typeof auth.$Infer.Session.user;

/** Se lanza cuando el usuario tiene sesión pero no tiene el rol que pide la acción. */
export class AccesoDenegado extends Error {
  constructor() {
    super("No tenés permiso para hacer esto.");
    this.name = "AccesoDenegado";
  }
}

/**
 * Devuelve el usuario con sesión, o `undefined` si no hay sesión válida. Es para las pantallas
 * públicas que cambian según quién las mira, como el detalle de un reclamo (M7): no protege nada.
 * Para cortar el paso a quien no tiene sesión, usar `requerirSesion` o `requerirRol`.
 */
export async function obtenerUsuarioConSesion(): Promise<UsuarioConSesion | undefined> {
  const datos = await auth.api.getSession({ headers: await headers() });
  return datos?.user;
}

/**
 * Devuelve el usuario con sesión o, si no hay sesión válida, lo envía al ingreso.
 * Lee la sesión de la base en cada pedido, así que un cambio de rol se aplica enseguida.
 * No llamarla dentro de un `try/catch`, porque el `catch` se tragaría la redirección.
 */
export async function requerirSesion(): Promise<UsuarioConSesion> {
  const usuario = await obtenerUsuarioConSesion();
  if (!usuario) redirect(RUTA_INGRESO);
  return usuario;
}

/**
 * Devuelve el usuario si tiene alguno de los roles indicados; si no, lanza `AccesoDenegado`.
 * Cada acción lista todos los roles que la pueden usar: un administrador no pasa
 * `requerirRol("operador")`, hay que escribir `requerirRol("operador", "administrador")`.
 * Sin sesión, envía al ingreso, igual que `requerirSesion`.
 */
export async function requerirRol(...roles: [Rol, ...Rol[]]): Promise<UsuarioConSesion> {
  const usuario = await requerirSesion();
  // Si por algún motivo el usuario no tuviera rol, ninguno coincide y no pasa.
  if (!roles.some((rol) => rol === usuario.rol)) throw new AccesoDenegado();
  return usuario;
}
