import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import { cn } from "@/shared/ui/utils";
import { COLOR_PRINCIPAL } from "./colores-de-la-app";
import { RegistrarServiceWorker } from "./registrar-service-worker";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
// Los títulos (h1 y h2) usan una letra con más carácter, parte de la identidad de la app (#231).
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-titulos" });

export const metadata: Metadata = {
  title: "RiojaReporta",
  description:
    "Reportá problemas de la vía pública de la ciudad de La Rioja y seguí su estado.",
};

// Color de la barra del navegador en el celular; el mismo que `theme_color` del manifiesto.
export const viewport: Viewport = {
  themeColor: COLOR_PRINCIPAL,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={cn("font-sans", geist.variable, bricolage.variable)}>
      <body>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
