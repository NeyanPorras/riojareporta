import { requerirRolEnPantalla } from "@/modules/auth";

/**
 * Pantalla 8, Bandeja del área: la pantalla principal de operadores y administradores, adonde
 * los lleva el ingreso (A6). Por ahora es provisional: la tabla de reclamos del área llega con G3.
 * Solo la pueden abrir operadores y administradores: un vecino vuelve al mapa, su pantalla principal.
 */
export async function PantallaBandeja() {
  await requerirRolEnPantalla("operador", "administrador");
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 px-6 py-6">
      <h1 className="text-2xl font-semibold">Reclamos del área</h1>
      <p className="text-sm text-muted-foreground">Esta pantalla todavía está en desarrollo.</p>
    </main>
  );
}
