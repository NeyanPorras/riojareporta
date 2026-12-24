import Link from "next/link";
import type { ReactNode } from "react";
import { RUTA_INGRESO, requerirSesion } from "@/shared/auth";
import { avisoDeEspera, esperaParaCambiarElNombre } from "@/shared/auth/nombre";
import { inicialDelUsuario, RUTA_BANDEJA } from "../rules";
import { BotonCerrarSesion } from "./boton-cerrar-sesion";
import { NombreDelPerfil } from "./nombre-del-perfil";

/**
 * Pantalla 7, Perfil (docs/wireframes): nombre, que se puede cambiar (#241), correo y "Cerrar sesión", que
 * vuelve al ingreso.
 * La puede abrir cualquiera con sesión, sea cual sea su rol; sin sesión, `requerirSesion` lleva al ingreso.
 * En lugar de la foto muestra la inicial: la foto de Google está en otro sitio y `next/image` solo
 * acepta los que se configuran de antemano.
 *
 * Al vecino se la muestra con su barra de pestañas, que la página pasa en `conBarraDelVecino` (#138).
 * Un operador o un administrador no la ve, porque esas pestañas no son para él: tiene un enlace para
 * volver a la bandeja, su pantalla principal (#214).
 */
export async function PantallaPerfil({
  conBarraDelVecino,
}: {
  conBarraDelVecino?: (pantalla: ReactNode) => ReactNode;
} = {}) {
  const usuario = await requerirSesion();
  const esVecino = usuario.rol === "vecino";
  const desde = esperaParaCambiarElNombre(usuario.nombreCambiadoEn);

  const pantalla = (
    // Con la barra, la pantalla ocupa el alto que le deja; sin ella, toda la ventana.
    <main
      className={`mx-auto flex max-w-sm flex-col items-center gap-3 px-6 py-10 ${esVecino ? "min-h-full" : "min-h-dvh"}`}
    >
      {!esVecino && (
        <Link href={RUTA_BANDEJA} className="self-start text-sm font-medium underline-offset-4 hover:underline">
          ← Volver a la bandeja
        </Link>
      )}
      <h1 className="self-start text-2xl font-bold">Perfil</h1>
      <div className="flex w-full flex-1 flex-col items-center gap-2 pt-6 text-center">
        <div
          aria-hidden
          className="flex size-24 items-center justify-center rounded-full bg-primary text-4xl font-semibold text-primary-foreground shadow-lg shadow-primary/25"
        >
          {inicialDelUsuario(usuario.name, usuario.email)}
        </div>
        <NombreDelPerfil nombre={usuario.name} espera={desde && avisoDeEspera(desde)} />
        <p className="text-sm text-muted-foreground">{usuario.email}</p>
      </div>
      <BotonCerrarSesion destino={RUTA_INGRESO} />
    </main>
  );

  return esVecino && conBarraDelVecino ? conBarraDelVecino(pantalla) : pantalla;
}
