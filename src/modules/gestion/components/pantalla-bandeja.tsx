import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { buttonVariants } from "@/shared/ui/button";
import { fechaDelReclamo } from "@/shared/ui/fecha";
import { NOMBRE_DEL_ESTADO } from "@/shared/ui/nombre-del-estado";
import { cn } from "@/shared/ui/utils";
import {
  obtenerBandejaDelArea,
  obtenerCategoriasDeLaBandeja,
  obtenerNombreDelArea,
  type ReclamoDeLaBandeja,
} from "../queries";
import {
  avisoDeBandejaVacia,
  direccionDeLaGestion,
  ESTADOS_DE_LA_BANDEJA,
  filtroDeLaBandeja,
  RUTA_CATEGORIAS,
} from "../rules";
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
  const [categorias, nombreDelArea] = await Promise.all([
    obtenerCategoriasDeLaBandeja(areaId),
    areaId === undefined ? undefined : obtenerNombreDelArea(areaId),
  ]);
  // Solo se aceptan las categorías de la bandeja: una de otra área en la dirección se ignora.
  const filtro = filtroDeLaBandeja(await parametros, categorias);
  const reclamos = await obtenerBandejaDelArea(areaId, filtro);

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 px-6 py-6">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-bandeja" className="text-2xl font-semibold">
            {areaId === undefined ? "Reclamos de todas las áreas" : "Reclamos del área"}
          </h1>
          {nombreDelArea && <p className="text-sm text-muted-foreground">Área: {nombreDelArea}</p>}
        </div>
        {/* Administración (pantalla 10) es solo para administradores. */}
        {usuario.rol === "administrador" && (
          <Link href={RUTA_CATEGORIAS} className={buttonVariants({ variant: "ghost" })}>
            Administración
          </Link>
        )}
      </header>
      <FiltrosDeLaBandeja estados={ESTADOS_DE_LA_BANDEJA} categorias={categorias} filtro={filtro} />
      {reclamos.length === 0 ? (
        <p className="text-sm text-muted-foreground">{avisoDeBandejaVacia(filtro)}</p>
      ) : (
        <TablaDeReclamos reclamos={reclamos} mostrarArea={areaId === undefined} />
      )}
      <p className="text-sm text-muted-foreground">Ordenados por cantidad de adhesiones.</p>
    </main>
  );
}

function TablaDeReclamos({ reclamos, mostrarArea }: { reclamos: ReclamoDeLaBandeja[]; mostrarArea: boolean }) {
  const celda = "px-3 py-2.5";
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table aria-labelledby="titulo-bandeja" className="w-full text-left text-sm">
        <thead className="border-b bg-muted/50 text-muted-foreground">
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
            <tr key={reclamo.id} className="relative border-b last:border-b-0 hover:bg-muted/50">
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
                <span className="inline-block rounded-md border px-2 py-0.5 text-xs">{NOMBRE_DEL_ESTADO[reclamo.estado]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
