/**
 * Las fotos de un reclamo en las pantallas del vecino: una tira que se desliza de costado, o un aviso
 * si no tiene fotos. La usan el detalle público (pantalla 3, M5) y el detalle de mi reclamo
 * (pantalla 6, R10). La gestión (G6) las muestra en una grilla, porque se usa en una pantalla ancha.
 */
export function FotosDelReclamo({ fotos }: { fotos: readonly string[] }) {
  if (fotos.length === 0) {
    return <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">Este reclamo no tiene fotos.</p>;
  }
  return (
    <ul aria-label="Fotos del reclamo" className="flex snap-x gap-2 overflow-x-auto">
      {fotos.map((foto, i) => (
        <li key={foto} className="w-4/5 shrink-0 snap-start">
          {/* Las fotos están en Supabase Storage y ya se comprimieron al subirlas (R3). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={foto}
            alt={`Foto ${i + 1} de ${fotos.length}`}
            loading="lazy"
            className="aspect-[4/3] w-full rounded-lg bg-muted object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
