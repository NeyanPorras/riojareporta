import { Suspense } from "react";
import { FormularioNuevaContrasena } from "./formulario-nueva-contrasena";

type Parametro = string | string[] | undefined;

/**
 * Pantalla para elegir una contraseña nueva (#115). Se llega con el enlace del correo: Better Auth
 * lo revisa y agrega a la dirección el código (`token`), o `error` si venció o ya se usó.
 */
export function PantallaNuevaContrasena({ token }: { token: Promise<Parametro> }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6 py-10">
      <h1 className="text-center text-2xl font-bold">Elegí una contraseña nueva</h1>
      <Suspense fallback={null}>
        <ConElToken token={token} />
      </Suspense>
    </main>
  );
}

async function ConElToken({ token }: { token: Promise<Parametro> }) {
  const valor = await token;
  return <FormularioNuevaContrasena token={typeof valor === "string" ? valor : ""} />;
}
