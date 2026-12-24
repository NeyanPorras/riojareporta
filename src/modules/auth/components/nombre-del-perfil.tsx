"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/shared/ui/button";
import { cambiarNombre } from "../cambiar-nombre";
import { Aviso } from "./opciones-de-ingreso";

/**
 * El nombre en la pantalla de perfil, con "Cambiar nombre" (#241): abre un formulario en el mismo
 * lugar y, al guardar, vuelve a pedir la pantalla para mostrar el nombre nuevo y su inicial.
 */
export function NombreDelPerfil({ nombre }: { nombre: string }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  // Al cerrar el formulario, el foco vuelve al botón que lo abrió. Al entrar al perfil, no.
  const [seCerro, setSeCerro] = useState(false);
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
        <Button variant="link" className="order-last h-11" autoFocus={seCerro} onClick={() => setEditando(true)}>
          Cambiar nombre
        </Button>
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
          defaultValue={nombre}
          required
          autoFocus
          className="h-11 rounded-lg border border-input bg-background px-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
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
