"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { cerrarSesion } from "../cerrar-sesion";
import { Aviso } from "./piezas-del-formulario";

/**
 * Botón "Cerrar sesión" de la pantalla de perfil (A7): cierra la sesión y lleva a `destino`, el ingreso.
 * La ruta llega desde el servidor porque `@/shared/auth` tiene la configuración de Better Auth,
 * que no puede llegar al navegador.
 */
export function BotonCerrarSesion({ destino }: { destino: string }) {
  const router = useRouter();
  const [aviso, setAviso] = useState<string | null>(null);
  const [cerrando, setCerrando] = useState(false);

  async function alTocar() {
    setCerrando(true);
    setAviso(null);
    const resultado = await cerrarSesion();
    if (resultado.ok) {
      // `replace` para que "Atrás" no vuelva al perfil; `refresh` descarta las pantallas que
      // el navegador guardó con la sesión abierta.
      router.replace(destino);
      router.refresh();
      return;
    }
    setAviso(resultado.mensaje);
    setCerrando(false);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {aviso && <Aviso mensaje={aviso} />}
      <Button variant="outline" className="h-11 w-full" onClick={alTocar} disabled={cerrando}>
        Cerrar sesión
      </Button>
    </div>
  );
}
