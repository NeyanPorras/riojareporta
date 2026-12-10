import Link from "next/link";

// Se muestra cuando el reclamo no existe, fue anulado o la dirección no tiene un número válido.
export default function ReclamoNoEncontrado() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-lg font-semibold">No encontramos ese reclamo</h1>
      <p className="text-sm text-muted-foreground">Puede que se haya anulado o que la dirección esté mal escrita.</p>
      <Link href="/" className="text-sm font-medium underline underline-offset-4">
        Volver al mapa
      </Link>
    </main>
  );
}
