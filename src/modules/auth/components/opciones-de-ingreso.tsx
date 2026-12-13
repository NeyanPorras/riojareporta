"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { LARGO_MINIMO_CONTRASENA } from "@/shared/auth/contrasena";
import { Button } from "@/shared/ui/button";
import { entrarConCorreo, registrarseConCorreo } from "../entrar-con-correo";
import { entrarConGoogle } from "../entrar-con-google";
import { direccionDespuesDeEntrar, PARAMETRO_VOLVER } from "../rules";

type Modo = "botones" | "entrar" | "registrarse";

/**
 * Los dos botones de la pantalla de ingreso y el formulario de correo electrónico.
 * `avisoDeGoogle` es el aviso con el que vuelve Google si el ingreso falló. Se oculta en cuanto
 * el usuario intenta entrar de nuevo, para que no quede junto a un aviso nuevo que ya no tiene
 * que ver con él.
 */
export function OpcionesDeIngreso({ avisoDeGoogle }: { avisoDeGoogle?: ReactNode }) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("botones");
  const [mostrarAvisoDeGoogle, setMostrarAvisoDeGoogle] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function conGoogle() {
    setMostrarAvisoDeGoogle(false);
    setEnviando(true);
    setAviso(null);
    try {
      // Si sale bien, el navegador se va a Google y esta pantalla se cierra.
      await entrarConGoogle(direccionDespuesDeEntrar(pantallaParaVolver()));
    } catch {
      setAviso("No se pudo entrar con Google. Probá de nuevo.");
      setEnviando(false);
    }
  }

  async function conCorreo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const email = String(datos.get("email"));
    const contrasena = String(datos.get("contrasena"));
    setEnviando(true);
    setAviso(null);
    const resultado =
      modo === "registrarse"
        ? await registrarseConCorreo({ nombre: String(datos.get("nombre")), email, contrasena })
        : await entrarConCorreo({ email, contrasena });
    if (resultado.ok) {
      // El servidor lee el rol y lleva a cada uno a su pantalla principal (A6), o al reclamo del que vino (#157).
      router.push(direccionDespuesDeEntrar(pantallaParaVolver()));
      router.refresh();
      return;
    }
    setAviso(resultado.mensaje);
    setEnviando(false);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {mostrarAvisoDeGoogle && avisoDeGoogle}
      {aviso && <Aviso mensaje={aviso} />}

      {modo === "botones" ? (
        <>
          <Button className="h-11 w-full" onClick={conGoogle} disabled={enviando}>
            Entrar con Google
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full"
            onClick={() => {
              setMostrarAvisoDeGoogle(false);
              setModo("entrar");
            }}
            disabled={enviando}
          >
            Entrar con correo electrónico
          </Button>
        </>
      ) : (
        <form onSubmit={conCorreo} className="flex flex-col gap-3">
          {modo === "registrarse" && <Campo etiqueta="Nombre" name="nombre" autoComplete="name" required />}
          <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" required />
          <Campo
            etiqueta="Contraseña"
            name="contrasena"
            type="password"
            autoComplete={modo === "registrarse" ? "new-password" : "current-password"}
            minLength={modo === "registrarse" ? LARGO_MINIMO_CONTRASENA : undefined}
            required
          />
          <Button type="submit" className="h-11 w-full" disabled={enviando}>
            {modo === "registrarse" ? "Crear cuenta" : "Entrar"}
          </Button>
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setModo(modo === "registrarse" ? "entrar" : "registrarse");
              setAviso(null);
            }}
          >
            {modo === "registrarse" ? "¿Ya tenés cuenta? Entrá" : "¿No tenés cuenta? Creá una"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setModo("botones");
              setAviso(null);
            }}
          >
            Volver
          </Button>
        </form>
      )}
    </div>
  );
}

/**
 * La pantalla a la que volver después de entrar, si la dirección del ingreso la trae (`?volver=`).
 * Se lee al tocar el botón, no al dibujar: así los botones no esperan a la dirección y no quedan
 * dentro de un `<Suspense>`. El servidor la vuelve a controlar en `/ingreso/continuar`.
 */
function pantallaParaVolver(): string | null {
  return new URLSearchParams(window.location.search).get(PARAMETRO_VOLVER);
}

/** Mensaje de error para el usuario. */
export function Aviso({ mensaje }: { mensaje: string }) {
  return (
    <p role="alert" className="w-full rounded-lg bg-destructive/10 p-3 text-center text-sm text-destructive">
      {mensaje}
    </p>
  );
}

function Campo({ etiqueta, ...props }: { etiqueta: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {etiqueta}
      <input
        className="h-11 rounded-lg border border-input bg-background px-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...props}
      />
    </label>
  );
}
