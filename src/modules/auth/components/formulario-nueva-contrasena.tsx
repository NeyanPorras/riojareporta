"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LARGO_MINIMO_CONTRASENA } from "@/shared/auth/contrasena";
import { Button } from "@/shared/ui/button";
import { cambiarContrasena } from "../entrar-con-correo";
import { Aviso, Campo, Confirmacion } from "./piezas-del-formulario";

const RUTA_INGRESO = "/ingreso";

/** Sin `token`, el enlace del correo no sirvió: no muestra el formulario. */
export function FormularioNuevaContrasena({ token }: { token: string }) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [lista, setLista] = useState(false);

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const contrasena = String(new FormData(evento.currentTarget).get("contrasena"));
    setEnviando(true);
    setAviso(null);
    const resultado = await cambiarContrasena({ token, contrasena });
    if (resultado.ok) setLista(true);
    else setAviso(resultado.mensaje);
    setEnviando(false);
  }

  if (!token || lista) {
    return (
      <>
        {lista ? (
          <Confirmacion mensaje="Tu contraseña quedó cambiada. Ya podés entrar." />
        ) : (
          <Aviso mensaje="El enlace venció o ya se usó. Pedí otro." />
        )}
        <Link href={RUTA_INGRESO} className="text-center text-sm font-medium underline-offset-4 hover:underline">
          Ir al ingreso
        </Link>
      </>
    );
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-3">
      {aviso && <Aviso mensaje={aviso} />}
      <Campo
        etiqueta="Contraseña nueva"
        name="contrasena"
        type="password"
        autoComplete="new-password"
        minLength={LARGO_MINIMO_CONTRASENA}
        required
      />
      <p className="text-sm text-muted-foreground">
        Tiene que tener al menos {LARGO_MINIMO_CONTRASENA} caracteres. Se cierran las sesiones abiertas.
      </p>
      <Button type="submit" className="h-11 w-full" disabled={enviando}>
        Guardar la contraseña
      </Button>
      <Link href={RUTA_INGRESO} className="text-center text-sm font-medium underline-offset-4 hover:underline">
        Ir al ingreso
      </Link>
    </form>
  );
}
