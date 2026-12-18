import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { COLOR_DEL_ESTADO, EtiquetaDeEstado, ICONO_DEL_ESTADO } from "@/shared/ui/estado-del-reclamo";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { cn } from "@/shared/ui/utils";
import {
  contarReclamosPorEstado,
  obtenerBandejaDelArea,
  obtenerCategoriasDeLaBandeja,
  obtenerNombreDelArea,
  type ReclamoDeLaBandeja,
} from "../queries";
import {
  avisoDeBandejaVacia,
  direccionDeLaBandeja,
  direccionDeLaGestion,
  ESTADOS_DE_LA_BANDEJA,
  filtroDeLaBandeja,
  RUTA_CATEGORIAS,
  type EstadoDeLaBandeja,
  type FiltroDeLaBandeja,
} from "../rules";
import { EncabezadoMunicipal } from "./encabezado-municipal";
import { FiltrosDeLaBandeja } from "./filtros-de-la-bandeja";

/**
 * Pantalla 8, Bandeja (docs/wireframes): la pantalla principal de operadores y administradores,
 * adonde los lleva el ingreso (A6). Muestra los reclamos ordenados por cantidad de adhesiones;
 * tocar una fila abre su gestión (pantalla 9, G6).
 * - El operador ve los reclamos de su área.
 * - El administrador no tiene área: ve los de todas, con una columna que dice de qué área es cada uno.
 * Se filtra por estado y por categoría (G4), y se busca por dirección (G5): los filtros llegan en
 * `parametros`, los de la dirección de la página.
 * Solo la pueden abrir operadores y administradores: un vecino vuelve al mapa, su pantalla principal.
 */
export async function PantallaBandeja({
  parametros,
}: {
  parametros: Promise<{ estado?: string | string[]; categoria?: string | string[]; buscar?: string | string[] }>;
}) {
  const usuario = await requerirRolEnPantalla("operador", "administrador");
  // Todo operador tiene un área: la base no admite uno sin área (ver docs/arquitectura.md).
  const areaId = usuario.rol === "operador" ? (usuario.areaId as number) : undefined;
  const [categorias, nombreDelArea, totales] = await Promise.all([
    obtenerCategoriasDeLaBandeja(areaId),
    areaId === undefined ? undefined : obtenerNombreDelArea(areaId),
    contarReclamosPorEstado(areaId),
  ]);
  // Solo se aceptan las categorías de la bandeja: una de otra área en la dirección se ignora.
  const filtro = filtroDeLaBandeja(await parametros, categorias);
  const reclamos = await obtenerBandejaDelArea(areaId, filtro);

  return (
    <>
      {/* Administración (pantalla 10) es solo para administradores. Perfil es para los dos: es donde
          el personal cierra la sesión (#227). */}
      <EncabezadoMunicipal
        enlaces={[
          ...(usuario.rol === "administrador" ? [{ nombre: "Administración", href: RUTA_CATEGORIAS }] : []),
          { nombre: "Perfil", href: "/perfil" },
        ]}
      />
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-6 py-6">
        <header className="flex flex-col gap-1">
          <h1 id="titulo-bandeja" className="text-2xl font-bold">
            {areaId === undefined ? "Reclamos de todas las áreas" : "Reclamos del área"}
          </h1>
          {nombreDelArea && <p className="text-sm text-muted-foreground">Área: {nombreDelArea}</p>}
        </header>
        <TotalesPorEstado totales={totales} filtro={filtro} />
        <FiltrosDeLaBandeja estados={ESTADOS_DE_LA_BANDEJA} categorias={categorias} filtro={filtro} />
        {reclamos.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
            {avisoDeBandejaVacia(filtro)}
          </p>
        ) : (
          <TablaDeReclamos reclamos={reclamos} mostrarArea={areaId === undefined} />
        )}
        <p className="text-sm text-muted-foreground">Ordenados por cantidad de adhesiones.</p>
      </main>
    </>
  );
}

/**
 * Cuántos reclamos hay en cada estado (#232), sin mirar los filtros. Cada total filtra la bandeja
 * por su estado, sin tocar la categoría ni lo buscado; el del estado elegido queda marcado.
 */
function TotalesPorEstado({ totales, filtro }: { totales: Record<EstadoDeLaBandeja, number>; filtro: FiltroDeLaBandeja }) {
  return (
    <nav aria-label="Resumen de la bandeja">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ESTADOS_DE_LA_BANDEJA.map((estado) => {
          const Icono = ICONO_DEL_ESTADO[estado];
          const elegido = filtro.estado === estado;
          return (
            <li key={estado}>
              <Link
                href={direccionDeLaBandeja({ ...filtro, estado })}
                aria-current={elegido ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50",
                  elegido && "border-primary ring-1 ring-primary",
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: COLOR_DEL_ESTADO[estado] }}
                >
                  <Icono className="size-5" />
                </span>
                <span className="flex flex-col">
                  <span className="text-2xl leading-none font-bold tabular-nums">{totales[estado as EstadoDeLaBandeja]}</span>
                  <span className="text-xs text-muted-foreground">{NOMBRE_DEL_ESTADO[estado]}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function TablaDeReclamos({ reclamos, mostrarArea }: { reclamos: ReclamoDeLaBandeja[]; mostrarArea: boolean }) {
  const celda = "px-3 py-2.5";
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
      <table aria-labelledby="titulo-bandeja" className="w-full text-left text-sm">
        <thead className="border-b bg-muted text-muted-foreground">
          <tr>
            <th scope="col" className={celda}>#</th>
            <th scope="col" className={celda}>Categoría</th>
            {mostrarArea && <th scope="col" className={celda}>Área</th>}
            <th scope="col" className={celda}>Dirección</th>
            <th scope="col" className={celda}>Fecha</th>
            <th scope="col" className={cn(celda, "text-right")}>Adhesiones</th>
            <th scope="col" className={celda}>Estado</th>
          </tr>
        </thead>
        <tbody>
          {reclamos.map((reclamo) => (
            // Toda la fila se puede tocar: el enlace del número se estira sobre ella (`after:inset-0`).
            // Con el teclado, se llega a cada fila con Tab y se abre con Enter.
            <tr key={reclamo.id} className="relative border-b last:border-b-0 hover:bg-accent">
              <td className={cn(celda, "font-medium")}>
                <Link
                  href={direccionDeLaGestion(reclamo.id)}
                  aria-label={`Reclamo ${reclamo.id}`}
                  className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {reclamo.id}
                </Link>
              </td>
              <td className={celda}>{reclamo.categoria}</td>
              {mostrarArea && <td className={celda}>{reclamo.area}</td>}
              <td className={celda}>{reclamo.direccion ?? <span className="text-muted-foreground">Sin dirección</span>}</td>
              <td className={celda}>{fechaDelReclamo(reclamo.creadoEn)}</td>
              <td className={cn(celda, "text-right tabular-nums")}>{reclamo.adhesiones}</td>
              <td className={celda}>
                <EtiquetaDeEstado estado={reclamo.estado} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
