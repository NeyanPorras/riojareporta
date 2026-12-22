import Link from "next/link";
import { requerirRolEnPantalla } from "@/modules/auth";
import { Button, buttonVariants } from "@/shared/ui/button";
import { darDeBajaOperador } from "../actions";
import { obtenerOperadoresParaAdministrar } from "../queries";
import { RUTA_OPERADORES } from "../rules";
import { MarcoDeAdministracion } from "./marco-de-administracion";

/**
 * Pantalla 10, Administración, sección Operadores (G10): la tabla de operadores con el área que
 * atiende cada uno, y los botones para dar de alta, cambiar el área y dar de baja. Sigue el esquema
 * de Categorías y Áreas. Solo la abre un administrador: un operador vuelve a su bandeja, y un
 * vecino, al mapa.
 */
export async function PantallaOperadores() {
  await requerirRolEnPantalla("administrador");
  const operadores = await obtenerOperadoresParaAdministrar();
  const celda = "px-3 py-2.5";

  return (
    <MarcoDeAdministracion seccion="Operadores">
      <div className="flex items-center justify-between gap-4">
        <h2 id="titulo-operadores" className="text-lg font-semibold">
          Operadores
        </h2>
        <Link href={`${RUTA_OPERADORES}/nuevo`} className={buttonVariants()}>
          + Nuevo operador
        </Link>
      </div>
      {operadores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay operadores.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table aria-labelledby="titulo-operadores" className="w-full text-left text-sm">
            <thead className="border-b bg-muted text-muted-foreground">
              <tr>
                <th scope="col" className={celda}>Nombre</th>
                <th scope="col" className={celda}>Correo</th>
                <th scope="col" className={celda}>Área</th>
                <th scope="col" className={celda}>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {operadores.map((operador) => (
                <tr key={operador.id} className="border-b last:border-b-0">
                  <th scope="row" className={`${celda} font-medium`}>{operador.nombre}</th>
                  <td className={celda}>{operador.correo}</td>
                  <td className={celda}>{operador.area}</td>
                  <td className={celda}>
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`${RUTA_OPERADORES}/${encodeURIComponent(operador.id)}`}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        Editar
                      </Link>
                      {/* Un formulario sin JavaScript propio: funciona aunque la página no haya terminado de cargar. */}
                      <form action={darDeBajaOperador.bind(null, operador.id)}>
                        <Button type="submit" variant="destructive" size="sm" aria-describedby="aviso-de-baja">
                          Dar de baja
                        </Button>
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
        Dar de baja a un operador lo vuelve vecino: puede seguir entrando, pero ya no ve la bandeja. Lo que
        anotó en el historial de los reclamos queda.
      </p>
    </MarcoDeAdministracion>
  );
}
