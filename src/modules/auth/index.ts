// Módulo `auth`: ingreso, sesión, roles y perfil del usuario.
// Los demás módulos solo importan lo que se exporta acá, nunca sus archivos internos.
export { entrarConCorreo, registrarseConCorreo, type ResultadoIngreso } from "./entrar-con-correo";
export { entrarConGoogle } from "./entrar-con-google";
export { PantallaIngreso } from "./components/pantalla-ingreso";
export { DespuesDeEntrar } from "./components/despues-de-entrar";
export { PantallaNuevaContrasena } from "./components/pantalla-nueva-contrasena";
export { PantallaPerfil } from "./components/pantalla-perfil";
export { requerirRolEnPantalla } from "./redirigir-segun-rol";
export { destinoSegunRol, direccionDeIngresoParaVolverA, RUTA_BANDEJA, RUTA_DESPUES_DE_ENTRAR, RUTA_MAPA } from "./rules";
