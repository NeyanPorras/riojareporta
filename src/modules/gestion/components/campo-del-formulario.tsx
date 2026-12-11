// Lo común de los formularios de Administración (pantalla 10): categorías (G8) y áreas (G9).

export const estiloDelCampo =
  "h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

/** Un campo con su etiqueta y, si lo hay, el error debajo (con id `<id>-error`, para `aria-describedby`). */
export function Campo({
  etiqueta,
  error,
  id,
  children,
}: {
  etiqueta: string;
  error?: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
