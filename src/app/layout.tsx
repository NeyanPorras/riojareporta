import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/shared/ui/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "RiojaReporta",
  description:
    "Reportá problemas de la vía pública de la ciudad de La Rioja y seguí su estado.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={cn("font-sans", geist.variable)}>
      <body>{children}</body>
    </html>
  );
}
