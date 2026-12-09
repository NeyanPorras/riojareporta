import Image from "next/image";
import { Suspense } from "react";
import { mensajeDeErrorDeIngreso } from "../rules";
import { Aviso, OpcionesDeIngreso } from "./opciones-de-ingreso";

type ErrorDeIngreso = string | string[] | undefined;

/**
 * Pantalla 1, Ingreso (docs/wireframes): logo, frase y los botones "Entrar con Google"
 * y "Entrar con correo electrónico". Es la misma para todos los roles.
 * `error` es el código con el que Google devuelve al usuario si el ingreso falló.
 */
export function PantallaIngreso({ error }: { error: Promise<ErrorDeIngreso> }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center gap-3 px-6 py-10">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Image src="/icon.svg" alt="RiojaReporta" width={96} height={96} priority />
        <h1 className="text-3xl font-semibold">RiojaReporta</h1>
        <p className="text-muted-foreground">Reportá problemas de tu calle en segundos</p>
      </div>
      {/* El error llega en la dirección, que se conoce recién al pedir la página, así que solo
          el aviso espera. Los botones quedan afuera del Suspense: si quedaran adentro, React los
          reemplazaría al llegar la dirección y se perdería lo que el usuario ya tocó.
          `OpcionesDeIngreso` deja de mostrar el aviso en cuanto el usuario intenta entrar de nuevo. */}
      <OpcionesDeIngreso
        avisoDeGoogle={
          <Suspense fallback={null}>
            <AvisoDeGoogle error={error} />
          </Suspense>
        }
      />
    </main>
  );
}

async function AvisoDeGoogle({ error }: { error: Promise<ErrorDeIngreso> }) {
  const mensaje = mensajeDeErrorDeIngreso(await error);
  return mensaje ? <Aviso mensaje={mensaje} /> : null;
}
