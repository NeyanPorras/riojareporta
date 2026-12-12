// Reglas del módulo `auth`: funciones puras, sin base de datos ni pantalla.

import { esAccesoDenegado, MENSAJE_ACCESO_DENEGADO } from "@/shared/auth/acceso-denegado";
import type { Rol } from "@/shared/db/schema";

/** Pantalla 2, Mapa: la pantalla principal del vecino. */
export const RUTA_MAPA = "/";

/** Pantalla 8, Bandeja del área: la pantalla principal de operadores y administradores. */
export const RUTA_BANDEJA = "/bandeja";

/**
 * Ruta a la que vuelve el usuario después de entrar, con Google o con su correo. Ahí el servidor
 * lee su rol y lo lleva a su pantalla principal (`destinoSegunRol`).
 */
export const RUTA_DESPUES_DE_ENTRAR = "/ingreso/continuar";

/**
 * Pantalla principal de cada rol (docs/wireframes, pantalla 1): el vecino va al mapa; el operador
 * y el administrador, a la bandeja. El administrador entra a la bandeja y desde ahí pasa a
 * Administración. Al agregar un rol a `ROLES`, TypeScript obliga a darle un destino acá.
 */
const DESTINO_POR_ROL: Record<Rol, string> = {
  vecino: RUTA_MAPA,
  operador: RUTA_BANDEJA,
  administrador: RUTA_BANDEJA,
};

/**
 * Pantalla a la que se lleva a cada usuario al entrar, según su rol. Recibe el rol tal como lo
 * entrega la sesión: si faltara o no fuera uno conocido, lleva al mapa, la pantalla con menos
 * permisos. La bandeja igual controla el rol por su cuenta.
 */
export function destinoSegunRol(rol: string | null | undefined): string {
  return rol && Object.hasOwn(DESTINO_POR_ROL, rol) ? DESTINO_POR_ROL[rol as Rol] : RUTA_MAPA;
}

const MENSAJES_DE_GOOGLE: Record<string, string> = {
  // El correo ya está registrado con contraseña y sin verificar: Better Auth no une las cuentas (ver A3).
  account_not_linked: "Ese correo ya tiene una cuenta con contraseña. Entrá con tu correo electrónico.",
  // La persona tocó "Cancelar" en la pantalla de Google.
  access_denied: "Cancelaste el ingreso con Google. Podés intentar de nuevo.",
};
const MENSAJE_GENERAL_DE_GOOGLE = "No se pudo entrar con Google. Probá de nuevo.";

/**
 * Mensaje para la pantalla de ingreso cuando Google devuelve al usuario con `?error=...`.
 * Recibe el valor tal como llega en la dirección; sin error, devuelve `null`.
 */
export function mensajeDeErrorDeIngreso(error: string | string[] | undefined): string | null {
  const codigo = Array.isArray(error) ? error[0] : error;
  if (!codigo) return null;
  return MENSAJES_DE_GOOGLE[codigo] ?? MENSAJE_GENERAL_DE_GOOGLE;
}

/**
 * Letra que muestra el círculo de la pantalla de perfil en lugar de la foto: la primera del nombre,
 * en mayúscula. Si el nombre está vacío, usa la del correo; si tampoco hay, un signo de pregunta.
 */
export function inicialDelUsuario(nombre: string | null | undefined, email: string | null | undefined): string {
  const texto = nombre?.trim() || email?.trim() || "";
  // `Array.from` toma la letra entera aunque ocupe dos posiciones, como algunos emojis.
  const [inicial] = Array.from(texto);
  return inicial ? inicial.toLocaleUpperCase("es-AR") : "?";
}

/** Lo que muestra la pantalla de error (`app/error.tsx`). */
export type TextosDelError = {
  titulo: string;
  explicacion: string;
  /** Si tiene sentido ofrecer "Probar de nuevo". Sin permiso, volver a intentarlo da lo mismo. */
  sePuedeReintentar: boolean;
};

/**
 * Textos de la pantalla de error según lo que falló. Si el usuario no tiene el rol que pedía la
 * acción (`AccesoDenegado`), lo dice; por ejemplo, si la Municipalidad le cambió el rol mientras
 * tenía la pantalla abierta. Cualquier otro error muestra un mensaje genérico, sin sus detalles.
 */
export function textosDelError(error: unknown): TextosDelError {
  if (esAccesoDenegado(error)) {
    return {
      titulo: MENSAJE_ACCESO_DENEGADO,
      explicacion: "Puede que hayan cambiado tu rol. Volvé al inicio para seguir desde tu pantalla.",
      sePuedeReintentar: false,
    };
  }
  return {
    titulo: "Algo salió mal",
    explicacion: "No pudimos completar lo que pediste. Probá de nuevo en unos minutos.",
    sePuedeReintentar: true,
  };
}
