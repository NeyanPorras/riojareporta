import { Suspense } from "react";
import { obtenerEstadoBase } from "@/shared/db/queries";
import { Button } from "@/shared/ui/button";
import { Mapa } from "@/shared/ui/mapa";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">RiojaReporta</h1>
      <Button>Nuevo reclamo</Button>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Consultando la base de datos…</p>}>
        <EstadoBase />
      </Suspense>
      {/* Muestra el mapa base de M1. Se reemplaza cuando la página de inicio pase a ser el mapa (M3). */}
      <Mapa className="max-w-2xl overflow-hidden rounded-lg border" />
    </main>
  );
}

// Prueba de conexión de la tarea B4. Se quita cuando la página de inicio pase a ser el mapa (M3).
async function EstadoBase() {
  const estado = await obtenerEstadoBase().catch(() => null);
  if (!estado) {
    return (
      <p className="text-sm text-destructive">
        No se pudo conectar a la base de datos. ¿Está levantada con `docker compose up -d`?
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      Base de datos conectada: PostgreSQL {estado.postgres}, PostGIS {estado.postgis}
    </p>
  );
}
