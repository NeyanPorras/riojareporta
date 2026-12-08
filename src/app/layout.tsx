import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RiojaReporta",
  description:
    "Reportá problemas de la vía pública de la ciudad de La Rioja y seguí su estado.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
