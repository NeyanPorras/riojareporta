import { Ban, CircleCheck, CircleX, Inbox, Wrench, type LucideIcon } from "lucide-react";
import type { EstadoReclamo } from "@/shared/db/schema";
import { NOMBRE_DEL_ESTADO } from "./nombre-del-estado";
import { cn } from "./utils";

/**
 * El color y el ícono de cada estado de un reclamo (#231). Los colores están en `globals.css`
 * (`--estado-…`); acá se eligen para cada estado. El color nunca va solo: la etiqueta dice el
 * nombre del estado y el pin del mapa lo dice en su `aria-label`.
 */
export const ICONO_DEL_ESTADO: Record<EstadoReclamo, LucideIcon> = {
  recibido: Inbox,
  en_proceso: Wrench,
  resuelto: CircleCheck,
  rechazado: CircleX,
  anulado: Ban,
};

/** El color del pin del mapa y del punto de la leyenda. */
export const COLOR_DEL_ESTADO: Record<EstadoReclamo, string> = {
  recibido: "var(--estado-recibido)",
  en_proceso: "var(--estado-en-proceso)",
  resuelto: "var(--estado-resuelto)",
  rechazado: "var(--estado-rechazado)",
  anulado: "var(--estado-anulado)",
};

// Las clases van escritas enteras para que Tailwind las encuentre.
const CLASES_DE_LA_ETIQUETA: Record<EstadoReclamo, string> = {
  recibido: "bg-estado-recibido-suave text-estado-recibido-texto",
  en_proceso: "bg-estado-en-proceso-suave text-estado-en-proceso-texto",
  resuelto: "bg-estado-resuelto-suave text-estado-resuelto-texto",
  rechazado: "bg-estado-rechazado-suave text-estado-rechazado-texto",
  anulado: "bg-estado-anulado-suave text-estado-anulado-texto",
};

/** La pastilla con el ícono y el nombre del estado. */
export function EtiquetaDeEstado({ estado, className }: { estado: EstadoReclamo; className?: string }) {
  const Icono = ICONO_DEL_ESTADO[estado];
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        CLASES_DE_LA_ETIQUETA[estado],
        className,
      )}
    >
      <Icono aria-hidden="true" className="size-3.5" />
      {NOMBRE_DEL_ESTADO[estado]}
    </span>
  );
}
