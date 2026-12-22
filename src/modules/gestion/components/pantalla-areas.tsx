import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { Button, buttonVariants } from "@/shared/ui/button";
import { cn } from "@/shared/ui/utils";
import { darDeAltaArea, darDeBajaArea } from "../actions";
import { obtenerAreasParaAdministrar } from "../queries";
import { RUTA_AREAS } from "../rules";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/**
 * Pantalla 10, Administración, sección Áreas (G9): la tabla de áreas con las categorías activas que
 * atiende cada una, y los botones para crear, editar y dar de baja. Sigue el esquema de Categorías.
 * Solo la abre un administrador: un operador vuelve a su bandeja, y un vecino, al mapa.
 */
export async function PantallaAreas() {
  await requerirRolEnPantalla("administrador");
  const areas = await obtenerAreasParaAdministrar();
  const celda = "px-3 py-2.5";

  return (
    <MarcoDeAdministracion seccion="Áreas">
      <div className="flex items-center justify-between gap-4">
        <h2 id="titulo-areas" className="text-lg font-semibold">
          Áreas
        </h2>
        <Link href={`${RUTA_AREAS}/nueva`} className={buttonVariants()}>
          + Nueva área
        </Link>
      </div>
      {areas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay áreas.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table aria-labelledby="titulo-areas" className="w-full text-left text-sm">
            <thead className="border-b bg-muted text-muted-foreground">
              <tr>
                <th scope="col" className={celda}>Nombre</th>
                <th scope="col" className={celda}>Categorías que atiende</th>
                <th scope="col" className={celda}>Activa</th>
                <th scope="col" className={celda}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {areas.map((area) => {
                const conCategorias = area.categorias.length > 0;
                return (
                  <tr key={area.id} className={cn("border-b last:border-b-0", !area.activa && "text-muted-foreground")}>
                    <th scope="row" className={cn(celda, "font-medium")}>{area.nombre}</th>
                    <td className={celda}>{conCategorias ? area.categorias.join(", ") : "Ninguna"}</td>
                    <td className={celda}>{area.activa ? "Sí" : "No"}</td>
                    <td className={celda}>
                      <div className="flex justify-end gap-2">
                        <Link href={`${RUTA_AREAS}/${area.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                          Editar
                        </Link>
                        {/* Un formulario sin JavaScript propio: funciona aunque la página no haya terminado de cargar. */}
                        <form action={(area.activa ? darDeBajaArea : darDeAltaArea).bind(null, area.id)}>
                          {area.activa ? (
                            // Con categorías activas no se puede dar de baja: el aviso de abajo dice por qué.
                            <Button
                              type="submit"
                              variant="destructive"
                              size="sm"
                              disabled={conCategorias}
                              aria-describedby={conCategorias ? "aviso-de-baja" : undefined}
                            >
                              Dar de baja
                            </Button>
                          ) : (
                            <Button type="submit" variant="outline" size="sm">
                              Dar de alta
                            </Button>
                          )}
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p id="aviso-de-baja" className="text-sm text-muted-foreground">
        Un área dada de baja ya no se ofrece para atender una categoría. No se puede dar de baja mientras
        atienda categorías activas: primero pasalas a otra área o dalas de baja.
      </p>
    </MarcoDeAdministracion>
  );
}
