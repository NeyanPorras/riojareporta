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

/**
 * Parámetro de la dirección con la pantalla a la que vuelve el vecino después de entrar (#157), por
 * ejemplo `/ingreso?volver=/reclamos/12`. Lo agrega el enlace "Ingresá" del detalle de un reclamo.
 */
export const PARAMETRO_VOLVER = "volver";

// El detalle de un reclamo (pantalla 3, M5): `/reclamos/<número>`. Es la única pantalla a la que se
// vuelve después de entrar: así nunca se lleva a nadie a otro sitio, por más que la dirección del
// ingreso traiga cualquier cosa (`https://...`, `//otro-sitio`, `/reclamos/nuevo`).
const PANTALLA_PARA_VOLVER = /^\/reclamos\/[1-9]\d{0,9}$/;

/** Indica si `ruta` es una pantalla a la que se puede volver después de entrar (#157). */
export function esPantallaParaVolver(ruta: string | null | undefined): ruta is string {
  return typeof ruta === "string" && PANTALLA_PARA_VOLVER.test(ruta);
}

/** Dirección del ingreso que, después de entrar, vuelve a `ruta`. La usa el enlace "Ingresá" del detalle. */
export function direccionDeIngresoParaVolverA(ruta: string): string {
  return `/ingreso?${PARAMETRO_VOLVER}=${encodeURIComponent(ruta)}`;
}

/**
 * Adónde manda el navegador al usuario después de entrar, con Google o con su correo: siempre a
 * `RUTA_DESPUES_DE_ENTRAR`, con la pantalla para volver si la hay y es válida.
 */
export function direccionDespuesDeEntrar(volver: string | null | undefined): string {
  return esPantallaParaVolver(volver)
    ? `${RUTA_DESPUES_DE_ENTRAR}?${PARAMETRO_VOLVER}=${encodeURIComponent(volver)}`
    : RUTA_DESPUES_DE_ENTRAR;
}

/**
 * La pantalla a la que se lleva al usuario que acaba de entrar. Un vecino vuelve a la pantalla de
 * la que vino, si es una a la que se puede volver (`esPantallaParaVolver`); si no, y para el
 * operador y el administrador, va a la pantalla principal de su rol (`destinoSegunRol`).
 */
export function destinoDespuesDeEntrar(rol: string | null | undefined, volver: string | string[] | undefined): string {
  const ruta = Array.isArray(volver) ? volver[0] : volver;
  return rol === "vecino" && esPantallaParaVolver(ruta) ? ruta : destinoSegunRol(rol);
}

/** Pantalla para elegir una contraseña nueva: lleva ahí el enlace del correo (#115). */
export const RUTA_NUEVA_CONTRASENA = "/ingreso/nueva-contrasena";

/**
 * Parámetro con el código del enlace para verificar el correo, por ejemplo `/ingreso?verificar=...`.
 * El enlace no verifica nada solo: el código se usa después de escribir la contraseña (#115).
 */
export const PARAMETRO_VERIFICAR = "verificar";

/** Pantalla del ingreso a la que lleva el correo de verificación, con la pantalla para volver si es válida. */
export function direccionParaVerificar(volver: string | null | undefined): string {
  return esPantallaParaVolver(volver) ? direccionDeIngresoParaVolverA(volver) : "/ingreso";
}

const MENSAJES_DE_ERROR: Record<string, string> = {
  // El correo ya está registrado con contraseña y sin verificar: Better Auth no une las cuentas (ver A3).
  // Si lo registró otra persona, el dueño lo recupera eligiendo una contraseña nueva (#115).
  account_not_linked:
    "Ese correo ya tiene una cuenta con contraseña sin verificar. Entrá con tu correo electrónico y, si no sabés la contraseña, elegí una nueva.",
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
  return Object.hasOwn(MENSAJES_DE_ERROR, codigo) ? MENSAJES_DE_ERROR[codigo] : MENSAJE_GENERAL_DE_GOOGLE;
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
