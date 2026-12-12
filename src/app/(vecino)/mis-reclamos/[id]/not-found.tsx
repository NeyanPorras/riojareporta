import Link from "next/link";

// Se muestra cuando el reclamo no existe, es de otro vecino o la dirección no tiene un número válido.
export default function MiReclamoNoEncontrado() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-lg font-semibold">No encontramos ese reclamo</h1>
      <p className="text-sm text-muted-foreground">Puede que la dirección esté mal escrita o que no sea uno de tus reclamos.</p>
      <Link href="/mis-reclamos" className="text-sm font-medium underline underline-offset-4">
        Volver a Mis reclamos
      </Link>
    </main>
  );
}
