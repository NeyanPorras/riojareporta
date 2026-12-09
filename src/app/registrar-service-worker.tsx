"use client";

import { useEffect } from "react";

// Registra el service worker (public/sw.js), que muestra un aviso cuando la app se abre sin conexión.
// `updateViaCache: "none"` hace que el navegador busque siempre la última versión de sw.js.
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((error) => {
      console.error("No se pudo registrar el service worker", error);
    });
  }, []);
  return null;
}
