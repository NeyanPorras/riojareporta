import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { Button, buttonVariants } from "@/shared/ui/button";
import { cn } from "@/shared/ui/utils";
import { darDeAltaCategoria, darDeBajaCategoria } from "../actions";
import { obtenerCategoriasParaAdministrar } from "../queries";
import { RUTA_CATEGORIAS } from "../rules";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/**
 * Pantalla 10, Administración, sección Categorías (G8): la tabla de categorías con el área que
 * atiende cada una, y los botones para crear, editar y dar de baja.
 * Solo la abre un administrador: un operador vuelve a su bandeja, y un vecino, al mapa.
 */
export async function PantallaCategorias() {
  await requerirRolEnPantalla("administrador");
  const categorias = await obtenerCategoriasParaAdministrar();
  const celda = "px-3 py-2.5";

  return (
    <MarcoDeAdministracion seccion="Categorías">
      <div className="flex items-center justify-between gap-4">
        <h2 id="titulo-categorias" className="text-lg font-semibold">
          Categorías
        </h2>
        <Link href={`${RUTA_CATEGORIAS}/nueva`} className={buttonVariants()}>
          + Nueva categoría
        </Link>
      </div>
      {categorias.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay categorías.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table aria-labelledby="titulo-categorias" className="w-full text-left text-sm">
            <thead className="border-b bg-muted text-muted-foreground">
              <tr>
                <th scope="col" className={celda}>Nombre</th>
                <th scope="col" className={celda}>Área que la atiende</th>
                <th scope="col" className={celda}>Activa</th>
                <th scope="col" className={celda}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {categorias.map((categoria) => (
                <tr key={categoria.id} className={cn("border-b last:border-b-0", !categoria.activa && "text-muted-foreground")}>
                  <th scope="row" className={cn(celda, "font-medium")}>{categoria.nombre}</th>
                  <td className={celda}>{categoria.area}</td>
                  <td className={celda}>{categoria.activa ? "Sí" : "No"}</td>
                  <td className={celda}>
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`${RUTA_CATEGORIAS}/${categoria.id}`}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        Editar
                      </Link>
                      {/* Un formulario sin JavaScript propio: funciona aunque la página no haya terminado de cargar. */}
                      <form
                        action={(categoria.activa ? darDeBajaCategoria : darDeAltaCategoria).bind(null, categoria.id)}
                      >
                        {categoria.activa ? (
                          <Button type="submit" variant="destructive" size="sm">
                            Dar de baja
                          </Button>
                        ) : (
                          // Con el área dada de baja no se puede dar de alta (G9): el aviso de abajo dice por qué.
                          <Button
                            type="submit"
                            variant="outline"
                            size="sm"
                            disabled={!categoria.areaActiva}
                            aria-describedby={categoria.areaActiva ? undefined : "aviso-de-baja"}
                          >
                            Dar de alta
                          </Button>
                        )}
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p id="aviso-de-baja" className="text-sm text-muted-foreground">
        Una categoría dada de baja ya no se ofrece al hacer un reclamo ni en el filtro del mapa. Sus
        reclamos siguen en la bandeja. Si su área también está dada de baja, para darla de alta primero
        pasala a otra área con Editar.
      </p>
    </MarcoDeAdministracion>
  );
}
