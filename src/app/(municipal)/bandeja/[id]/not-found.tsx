import Link from "next/link";
import { RUTA_BANDEJA } from "@/modules/auth";

// Se muestra cuando el reclamo no existe, fue anulado, es de otra área o la dirección no tiene un
// número válido. Para el operador, un reclamo de otra área es como si no existiera.
export default function ReclamoNoEncontradoEnLaBandeja() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-lg font-semibold">No encontramos ese reclamo</h1>
      <p className="text-sm text-muted-foreground">
        Puede que se haya anulado, que no sea de tu área o que la dirección esté mal escrita.
      </p>
      <Link href={RUTA_BANDEJA} className="text-sm font-medium underline underline-offset-4">
        Volver a la bandeja
      </Link>
    </main>
  );
}
