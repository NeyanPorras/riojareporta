/** Estilo de un campo de los formularios de gestión. Con `aria-invalid`, el borde se pone en rojo. */
export const estiloDelCampo =
  "h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

/**
 * Un campo de formulario con su etiqueta y, si no está bien, el mensaje debajo, con el id
 * `<id>-error` para el `aria-describedby` del control. `ayuda` es un texto fijo debajo de la
 * etiqueta, con el id `<id>-ayuda`.
 */
export function Campo({
  etiqueta,
  error,
  ayuda,
  id,
  children,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
      </label>
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
