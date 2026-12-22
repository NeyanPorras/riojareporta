"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { LARGO_MINIMO_CONTRASENA } from "@/shared/auth/contrasena";
import { Button } from "@/shared/ui/button";
import {
  entrarConCorreo,
  pedirCambioDeContrasena,
  reenviarVerificacion,
  registrarseConCorreo,
  type ResultadoIngreso,
} from "../entrar-con-correo";
import { entrarConGoogle } from "../entrar-con-google";
import { direccionDespuesDeEntrar, PARAMETRO_VERIFICAR, PARAMETRO_VOLVER } from "../rules";
import { Aviso, Campo, Confirmacion } from "./piezas-del-formulario";

// `revisar-verificacion` y `revisar-contrasena` le dicen al usuario que mire su correo (#115).
type Modo = "botones" | "entrar" | "registrarse" | "recuperar" | "revisar-verificacion" | "revisar-contrasena";

/**
 * Los dos botones de la pantalla de ingreso y el formulario de correo electrónico.
 * `avisoInicial` es el aviso con el que se llega a la pantalla: el ingreso con Google falló, o
 * tocó el enlace para verificar su correo. Se oculta en cuanto el usuario intenta entrar, para que no
 * quede junto a un aviso nuevo que ya no tiene que ver con él.
 */
export function OpcionesDeIngreso({ avisoInicial }: { avisoInicial?: ReactNode }) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>("botones");
  const [mostrarAvisoInicial, setMostrarAvisoInicial] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // El correo con el que se registró, quiso entrar o pidió otra contraseña.
  const [email, setEmail] = useState("");
  const [faltaVerificar, setFaltaVerificar] = useState(false);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setAviso(null);
    setConfirmacion(null);
    setFaltaVerificar(false);
  }

  /** Hace el pedido con los botones apagados. Si falla muestra el aviso; si sale bien devuelve `true`. */
  async function enviar(pedido: () => Promise<ResultadoIngreso>) {
    setEnviando(true);
    setAviso(null);
    setConfirmacion(null);
    setFaltaVerificar(false);
    const resultado = await pedido();
    if (!resultado.ok) {
      setAviso(resultado.mensaje);
      setFaltaVerificar(resultado.faltaVerificar ?? false);
    }
    return resultado.ok;
  }

  async function conGoogle() {
    setMostrarAvisoInicial(false);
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
    const correo = String(datos.get("email")).trim();
    const contrasena = String(datos.get("contrasena"));
    setEmail(correo);
    if (modo === "registrarse") {
      const nombre = String(datos.get("nombre"));
      if (await enviar(() => registrarseConCorreo({ nombre, email: correo, contrasena, volver: pantallaParaVolver() }))) {
        cambiarModo("revisar-verificacion");
      }
    } else if (await enviar(() => entrarConCorreo({ email: correo, contrasena, codigo: parametro(PARAMETRO_VERIFICAR) }))) {
      // El servidor lee el rol y lleva a cada uno a su pantalla principal (A6), o al reclamo del que vino (#157).
      // Los botones siguen apagados hasta que cambia la pantalla.
      router.push(direccionDespuesDeEntrar(pantallaParaVolver()));
      router.refresh();
      return;
    }
    setEnviando(false);
  }

  async function verificarDeNuevo() {
    if (await enviar(() => reenviarVerificacion({ email, volver: pantallaParaVolver() }))) {
      cambiarModo("revisar-verificacion");
      setConfirmacion("Te mandamos otro correo.");
    }
    setEnviando(false);
  }

  async function recuperar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const correo = String(new FormData(evento.currentTarget).get("email")).trim();
    setEmail(correo);
    if (await enviar(() => pedirCambioDeContrasena(correo))) cambiarModo("revisar-contrasena");
    setEnviando(false);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {mostrarAvisoInicial && avisoInicial}
      {aviso && <Aviso mensaje={aviso} />}
      {confirmacion && <Confirmacion mensaje={confirmacion} />}
      {faltaVerificar && (
        <Button variant="outline" className="h-11 w-full" onClick={verificarDeNuevo} disabled={enviando}>
          Mandar otro enlace
        </Button>
      )}

      {modo === "botones" && (
        <>
          <Button className="h-11 w-full" onClick={conGoogle} disabled={enviando}>
            Entrar con Google
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full"
            onClick={() => {
              setMostrarAvisoInicial(false);
              cambiarModo("entrar");
            }}
            disabled={enviando}
          >
            Entrar con correo electrónico
          </Button>
        </>
      )}

      {(modo === "entrar" || modo === "registrarse") && (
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
          {modo === "entrar" && (
            <Button type="button" variant="link" onClick={() => cambiarModo("recuperar")}>
              ¿Olvidaste tu contraseña?
            </Button>
          )}
          <Button
            type="button"
            variant="link"
            onClick={() => cambiarModo(modo === "registrarse" ? "entrar" : "registrarse")}
          >
            {modo === "registrarse" ? "¿Ya tenés cuenta? Entrá" : "¿No tenés cuenta? Creá una"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => cambiarModo("botones")}>
            Volver
          </Button>
        </form>
      )}

      {modo === "recuperar" && (
        <form onSubmit={recuperar} className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Escribí el correo de tu cuenta y te mandamos un enlace para elegir una contraseña nueva.
          </p>
          <Campo
            etiqueta="Correo electrónico"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={email}
            required
          />
          <Button type="submit" className="h-11 w-full" disabled={enviando}>
            Mandar el enlace
          </Button>
          <Button type="button" variant="ghost" onClick={() => cambiarModo("entrar")}>
            Volver
          </Button>
        </form>
      )}

      {(modo === "revisar-verificacion" || modo === "revisar-contrasena") && (
        <div className="flex flex-col gap-3">
          <h2 className="text-center text-xl font-semibold">Revisá tu correo</h2>
          <p className="text-center text-sm break-words text-muted-foreground">
            {modo === "revisar-verificacion"
              ? `Te mandamos un correo a ${email}. Tocá el enlace y entrá con tu contraseña para verificar tu cuenta.`
              : `Si hay una cuenta con ${email}, te mandamos un enlace para elegir una contraseña nueva.`}
          </p>
          <p className="text-center text-sm text-muted-foreground">
            El enlace vence en 1 hora. Si no lo ves, fijate en el correo no deseado.
          </p>
          {modo === "revisar-verificacion" && (
            <Button variant="outline" className="h-11 w-full" onClick={verificarDeNuevo} disabled={enviando}>
              Mandar otro enlace
            </Button>
          )}
          <Button variant="ghost" onClick={() => cambiarModo("entrar")}>
            Volver
          </Button>
        </div>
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
  return parametro(PARAMETRO_VOLVER);
}

function parametro(nombre: string): string | null {
  return new URLSearchParams(window.location.search).get(nombre);
}
