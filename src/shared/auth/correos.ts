import type { Correo } from "@/shared/correo";

// Los correos del ingreso (#115). No llevan el nombre de la cuenta: lo escribe quien se registra, que
// puede no ser el dueño del correo, y serviría para mandarle cualquier texto a otra persona.

/** Cuánto duran los enlaces de los dos correos, en segundos. Los textos dicen "1 hora". */
export const DURACION_DE_LOS_ENLACES = 60 * 60;

/** Para confirmar que el correo es de quien se registró. */
export function correoParaVerificar(para: string, url: string): Correo {
  return {
    para,
    asunto: "Verificá tu correo en RiojaReporta",
    parrafos: ["Alguien creó una cuenta de RiojaReporta con este correo. Si fuiste vos, tocá el enlace y entrá con tu contraseña."],
    enlace: { texto: "Verificar mi correo", url },
    aclaraciones: [
      "El enlace vence en 1 hora.",
      "Si no creaste una cuenta, ignorá este correo: nadie puede entrar sin este enlace.",
    ],
  };
}

/** Para elegir una contraseña nueva. */
export function correoParaCambiarContrasena(para: string, url: string): Correo {
  return {
    para,
    asunto: "Elegí una contraseña nueva en RiojaReporta",
    parrafos: ["Recibimos un pedido para cambiar la contraseña de tu cuenta de RiojaReporta."],
    enlace: { texto: "Elegir una contraseña nueva", url },
    aclaraciones: [
      "El enlace vence en 1 hora y sirve una sola vez. Al cambiar la contraseña se cierran las sesiones abiertas.",
      "Si no lo pediste, ignorá este correo: tu contraseña sigue siendo la misma.",
    ],
  };
}

/**
 * Para quien intenta registrarse con un correo que ya tiene cuenta. La pantalla no lo dice, porque
 * revelaría quién está registrado: lo dice este correo, que solo ve el dueño.
 */
export function correoDeCuentaExistente(para: string, url: string): Correo {
  return {
    para,
    asunto: "Ya tenés una cuenta en RiojaReporta",
    parrafos: [
      "Alguien intentó crear una cuenta de RiojaReporta con este correo, pero ya existe una.",
      "Si fuiste vos, entrá con Google o con tu contraseña. Si no la sabés, elegí una nueva con «¿Olvidaste tu contraseña?».",
    ],
    enlace: { texto: "Ir a RiojaReporta", url },
    aclaraciones: ["Si no fuiste vos, no hace falta que hagas nada: la cuenta no cambió."],
  };
}
