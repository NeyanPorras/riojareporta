import Image from "next/image";
import { Suspense } from "react";
import { mensajeDeErrorDeIngreso } from "../rules";
import { OpcionesDeIngreso } from "./opciones-de-ingreso";
import { Aviso, Confirmacion } from "./piezas-del-formulario";

type Parametro = string | string[] | undefined;
type ParametrosDelIngreso = Promise<{ error?: Parametro; verificar?: Parametro }>;

/**
 * Pantalla 1, Ingreso (docs/wireframes): logo, frase y los botones "Entrar con Google"
 * y "Entrar con correo electrónico". Es la misma para todos los roles.
 * `parametros` son los de la dirección: `error` es el código con el que vuelve el usuario si falló el
 * ingreso con Google, y `verificar`, el código del enlace para verificar su correo (#115).
 */
export function PantallaIngreso({ parametros }: { parametros: ParametrosDelIngreso }) {
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-sm flex-col items-center gap-3 overflow-hidden px-6 py-10">
      <Cerros />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Image
          src="/icon.svg"
          alt="RiojaReporta"
          width={112}
          height={112}
          priority
          className="rounded-[28px] shadow-xl shadow-primary/25"
        />
        <h1 className="text-4xl font-bold">
          Rioja<span className="text-primary">Reporta</span>
        </h1>
        <p className="max-w-60 text-balance text-muted-foreground">Reportá problemas de tu calle en segundos</p>
      </div>
      {/* El aviso llega en la dirección, que se conoce recién al pedir la página, así que solo
          el aviso espera. Los botones quedan afuera del Suspense: si quedaran adentro, React los
          reemplazaría al llegar la dirección y se perdería lo que el usuario ya tocó.
          `OpcionesDeIngreso` deja de mostrar el aviso en cuanto el usuario intenta entrar de nuevo. */}
      <OpcionesDeIngreso
        avisoInicial={
          <Suspense fallback={null}>
            <AvisoInicial parametros={parametros} />
          </Suspense>
        }
      />
    </main>
  );
}

/**
 * Los cerros riojanos de fondo, arriba de la pantalla (#231). Son decoración: no los lee un lector de
 * pantalla y no reciben toques.
 */
function Cerros() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 160"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 h-48 w-full text-primary"
    >
      <path d="M0 0h400v96l-70-38-60 44-80-70-90 76-50-30L0 112z" fill="currentColor" opacity="0.12" />
      <path d="M0 0h400v52l-90 40-70-36-90 52-80-48L0 84z" fill="currentColor" opacity="0.1" />
    </svg>
  );
}

async function AvisoInicial({ parametros }: { parametros: ParametrosDelIngreso }) {
  const { error, verificar } = await parametros;
  const mensaje = mensajeDeErrorDeIngreso(error);
  if (mensaje) return <Aviso mensaje={mensaje} />;
  return verificar ? (
    <Confirmacion mensaje="Falta un paso: entrá con tu correo y contraseña para verificar tu cuenta." />
  ) : null;
}
