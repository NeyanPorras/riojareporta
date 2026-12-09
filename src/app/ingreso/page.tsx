import type { Metadata } from "next";
import { PantallaIngreso } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Ingreso · RiojaReporta",
};

export default function Ingreso({ searchParams }: PageProps<"/ingreso">) {
  return <PantallaIngreso error={searchParams.then((parametros) => parametros.error)} />;
}
