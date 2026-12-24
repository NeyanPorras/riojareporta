"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { DIAS_ENTRE_CAMBIOS_DE_NOMBRE, LARGO_MAXIMO_NOMBRE } from "@/shared/auth/nombre";
import { Button } from "@/shared/ui/button";
import { cambiarNombre } from "../cambiar-nombre";
import { Aviso } from "./opciones-de-ingreso";

/**
 * El nombre en la pantalla de perfil, con "Cambiar nombre" (#241): abre un formulario en el mismo
 * lugar y, al guardar, vuelve a pedir la pantalla para mostrar el nombre nuevo y su inicial.
 * Si todavía no pasó el plazo desde el último cambio, `espera` dice desde cuándo se puede y ocupa el
 * lugar del botón.
 */
export function NombreDelPerfil({ nombre, espera }: { nombre: string; espera: string | null }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  // Al cerrar el formulario, el foco vuelve al botón que lo abrió o, si ya no está, al aviso de la
  // espera. Al entrar al perfil, no se mueve.
  const [seCerro, setSeCerro] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const avisoDeLaEspera = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (seCerro && !editando) (boton.current ?? avisoDeLaEspera.current)?.focus();
  }, [seCerro, editando]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, guardar] = useTransition();

  function cerrar() {
    setEditando(false);
    setSeCerro(true);
    setAviso(null);
  }

  function alGuardar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const escrito = String(new FormData(evento.currentTarget).get("nombre") ?? "");
    setAviso(null);
    guardar(async () => {
      const resultado = await cambiarNombre(escrito);
      // Después de un `await` hay que volver a marcar la transición: así el formulario se cierra
      // recién cuando llega la pantalla nueva, y no se llega a ver el nombre anterior.
      guardar(() => {
        if (!resultado.ok) return setAviso(resultado.mensaje);
        router.refresh();
        cerrar();
      });
    });
  }

  if (!editando) {
    return (
      <>
        <p className="max-w-full text-lg font-semibold wrap-anywhere">{nombre}</p>
        {espera ? (
          <p ref={avisoDeLaEspera} tabIndex={-1} className="order-last pt-3 text-sm text-muted-foreground outline-none">
            {espera}
          </p>
        ) : (
          <Button ref={boton} variant="link" className="order-last h-11" onClick={() => setEditando(true)}>
            Cambiar nombre
          </Button>
        )}
      </>
    );
  }

  return (
    // `noValidate`: el aviso del nombre vacío lo muestra la app, en castellano y también si son espacios.
    <form onSubmit={alGuardar} noValidate className="flex w-full flex-col gap-3 text-left">
      {aviso && <Aviso mensaje={aviso} />}
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nombre
        <input
          name="nombre"
          autoComplete="name"
          maxLength={LARGO_MAXIMO_NOMBRE}
          aria-describedby="nombre-ayuda"
          defaultValue={nombre}
          required
          autoFocus
          className="h-11 rounded-lg border border-input bg-background px-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <p id="nombre-ayuda" className="text-sm text-muted-foreground">
        Después de cambiarlo, vas a tener que esperar {DIAS_ENTRE_CAMBIOS_DE_NOMBRE} días para volver a hacerlo.
      </p>
      <div className="flex gap-2">
        <Button type="submit" className="h-11 flex-1" disabled={guardando}>
          Guardar
        </Button>
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={cerrar} disabled={guardando}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
