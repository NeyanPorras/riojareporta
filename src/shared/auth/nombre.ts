/**
 * Si un nombre no tiene nada escrito, o solo espacios. Lo usan el servidor (`databaseHooks`) y el
 * formulario del perfil: por eso está en su propio archivo, sin nada del servidor.
 */
export function esNombreVacio(nombre: string): boolean {
  return nombre.trim() === "";
}
