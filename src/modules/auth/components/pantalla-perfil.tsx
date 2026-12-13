import { RUTA_INGRESO, requerirSesion } from "@/shared/auth";
import { inicialDelUsuario } from "../rules";
import { BotonCerrarSesion } from "./boton-cerrar-sesion";

/**
 * Pantalla 7, Perfil (docs/wireframes): nombre, correo y "Cerrar sesión", que vuelve al ingreso.
 * La puede abrir cualquiera con sesión, sea cual sea su rol; sin sesión, `requerirSesion` lleva al ingreso.
 * En lugar de la foto muestra la inicial: la foto de Google está en otro sitio y `next/image` solo
 * acepta los que se configuran de antemano.
 */
export async function PantallaPerfil() {
  const usuario = await requerirSesion();
  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col items-center gap-3 px-6 py-10">
      <h1 className="self-start text-2xl font-semibold">Perfil</h1>
      <div className="flex flex-1 flex-col items-center gap-2 pt-6 text-center">
        <div
          aria-hidden
          className="flex size-20 items-center justify-center rounded-full bg-muted text-3xl font-semibold text-muted-foreground"
        >
          {inicialDelUsuario(usuario.name, usuario.email)}
        </div>
        <p className="text-lg font-semibold">{usuario.name}</p>
        <p className="text-sm text-muted-foreground">{usuario.email}</p>
      </div>
      <BotonCerrarSesion destino={RUTA_INGRESO} />
    </main>
  );
}
