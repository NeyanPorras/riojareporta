import type { MetadataRoute } from "next";

// Manifiesto web: permite instalar la app en el celular. Next.js lo sirve en /manifest.webmanifest.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RiojaReporta",
    short_name: "RiojaReporta",
    description: "Reportá problemas de la vía pública de la ciudad de La Rioja y seguí su estado.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Sin bordes y con margen: Android puede recortarlo en círculo u otras formas.
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
