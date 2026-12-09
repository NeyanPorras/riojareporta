import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/shared/ui/utils";
import { RegistrarServiceWorker } from "./registrar-service-worker";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "RiojaReporta",
  description:
    "Reportá problemas de la vía pública de la ciudad de La Rioja y seguí su estado.",
};

// Color de la barra del navegador en el celular; coincide con `theme_color` del manifiesto.
export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={cn("font-sans", geist.variable)}>
      <body>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
