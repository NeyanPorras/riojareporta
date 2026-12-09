// Módulo `auth`: ingreso, sesión, roles y perfil del usuario.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { entrarConCorreo, registrarseConCorreo, type ResultadoIngreso } from "./entrar-con-correo";
export { entrarConGoogle } from "./entrar-con-google";
export { PantallaIngreso } from "./components/pantalla-ingreso";
