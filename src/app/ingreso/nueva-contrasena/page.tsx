import type { Metadata } from "next";
import { PantallaNuevaContrasena } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Contraseña nueva · RiojaReporta",
  // La dirección lleva el código para cambiar la contraseña: que no se mande a ningún otro sitio.
  referrer: "no-referrer",
};

export default function NuevaContrasena({ searchParams }: PageProps<"/ingreso/nueva-contrasena">) {
  return <PantallaNuevaContrasena token={searchParams.then((parametros) => parametros.token)} />;
}
