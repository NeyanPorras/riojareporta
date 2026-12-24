// Piezas que comparten los formularios del ingreso y de la contraseña nueva.

/** Mensaje de error para el usuario. */
export function Aviso({ mensaje }: { mensaje: string }) {
  return (
    <p role="alert" className="w-full rounded-lg bg-destructive/10 p-3 text-center text-sm text-destructive">
      {mensaje}
    </p>
  );
}

/** Mensaje de que algo salió bien. */
export function Confirmacion({ mensaje }: { mensaje: string }) {
  return (
    <p role="status" className="w-full rounded-lg bg-primary/10 p-3 text-center text-sm">
      {mensaje}
    </p>
  );
}

export function Campo({ etiqueta, ...props }: { etiqueta: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {etiqueta}
      <input
        className="h-11 rounded-lg border border-input bg-background px-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...props}
      />
    </label>
  );
}
