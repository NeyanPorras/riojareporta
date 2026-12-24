import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { enviarCorreoSinEsperar } from "@/shared/correo";
import { db } from "@/shared/db";
import * as schema from "@/shared/db/schema";
import { LARGO_MINIMO_CONTRASENA } from "./contrasena";
import {
  correoDeCuentaExistente,
  correoParaCambiarContrasena,
  correoParaVerificar,
  DURACION_DE_LOS_ENLACES,
} from "./correos";

/** Dirección completa de la pantalla de ingreso, para los correos. No sale del pedido, que se puede falsificar. */
function direccionDelIngreso() {
  return new URL("/ingreso", process.env.BETTER_AUTH_URL ?? "http://localhost:3000");
}

/**
 * El enlace del correo de verificación. No es el de Better Auth, que verifica con solo abrirlo: si
 * otra persona registró ese correo, el dueño le activaría la cuenta con la contraseña de ella. Este
 * lleva al ingreso con el código, que se usa recién al escribir la contraseña (`entrarConCorreo`).
 */
function enlaceParaVerificar(url: string, token: string) {
  const ingreso = direccionDelIngreso();
  // Conserva el reclamo del que vino (#157). La pantalla de ingreso lo vuelve a controlar.
  const vuelta = new URL(new URL(url).searchParams.get("callbackURL") ?? "/", ingreso);
  const volver = vuelta.searchParams.get("volver");
  if (volver) ingreso.searchParams.set("volver", volver);
  ingreso.searchParams.set("verificar", token);
  return ingreso.href;
}

// Configuración de Better Auth. Usa las tablas de `shared/db/schema.ts`, con nombres en castellano,
// así que se le indica cómo se llama cada tabla y cada campo (ver docs/arquitectura.md, "Tablas de Better Auth").
// La clave y la URL se toman de BETTER_AUTH_SECRET y BETTER_AUTH_URL (ver `.env.example`).
// Métodos de ingreso: Google (A2) y correo electrónico (A3).
export const auth = betterAuth({
  appName: "RiojaReporta",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  user: {
    modelName: "usuario",
    fields: {
      name: "nombre",
      emailVerified: "emailVerificado",
      image: "imagen",
      createdAt: "creadoEn",
      updatedAt: "actualizadoEn",
    },
    // El rol y el área los asigna la Municipalidad: el usuario no puede elegirlos al registrarse.
    additionalFields: {
      rol: { type: "string", required: false, defaultValue: "vecino", input: false },
      areaId: { type: "number", required: false, input: false },
    },
  },
  session: {
    // Sin `cookieCache`: así el rol se lee de la base en cada pedido (ver `requerir.ts`).
    // Activarlo haría que un cambio de rol tarde en aplicarse.
    modelName: "sesion",
    fields: {
      userId: "usuarioId",
      expiresAt: "expiraEn",
      ipAddress: "direccionIp",
      userAgent: "agenteUsuario",
      createdAt: "creadoEn",
      updatedAt: "actualizadoEn",
    },
  },
  account: {
    // Google no se vincula con una cuenta de correo y contraseña cuyo correo nadie verificó.
    // Si no, alguien podría registrar el correo de otra persona y, cuando esa persona entrara con Google,
    // los dos compartirían la cuenta. Es el valor por defecto; se escribe para que nadie lo cambie sin saberlo.
    accountLinking: { requireLocalEmailVerified: true },
    modelName: "cuenta",
    fields: {
      userId: "usuarioId",
      providerId: "proveedor",
      accountId: "idEnProveedor",
      accessToken: "tokenAcceso",
      refreshToken: "tokenRefresco",
      idToken: "tokenId",
      accessTokenExpiresAt: "tokenAccesoExpiraEn",
      refreshTokenExpiresAt: "tokenRefrescoExpiraEn",
      scope: "alcance",
      password: "contrasena",
      createdAt: "creadoEn",
      updatedAt: "actualizadoEn",
    },
  },
  verification: {
    modelName: "verificacion",
    fields: {
      identifier: "identificador",
      value: "valor",
      expiresAt: "expiraEn",
      createdAt: "creadoEn",
      updatedAt: "actualizadoEn",
    },
  },
  // Ingreso con correo y contraseña. Quien se registra queda como vecino, pero no puede entrar hasta
  // confirmar el correo con el enlace que le llega (#115): así nadie usa la app con el correo de otro.
  emailAndPassword: {
    enabled: true,
    minPasswordLength: LARGO_MINIMO_CONTRASENA,
    // Además, al registrarse, Better Auth responde lo mismo si el correo ya tenía cuenta.
    requireEmailVerification: true,
    onExistingUserSignUp: async ({ user }) => {
      enviarCorreoSinEsperar(correoDeCuentaExistente(user.email, direccionDelIngreso().href));
    },
    sendResetPassword: async ({ user, url }) => {
      enviarCorreoSinEsperar(correoParaCambiarContrasena(user.email, url));
    },
    resetPasswordTokenExpiresIn: DURACION_DE_LOS_ENLACES,
    // Si otra persona había entrado a la cuenta, al cambiar la contraseña queda afuera.
    revokeSessionsOnPasswordReset: true,
    // El enlace llegó a ese correo, así que quien cambió la contraseña es el dueño: queda verificado.
    // Así recupera su correo alguien a quien se lo registraron, y también puede entrar con Google.
    onPasswordReset: async ({ user }) => {
      await db.update(schema.usuario).set({ emailVerificado: true }).where(eq(schema.usuario.id, user.id));
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url, token }) => {
      enviarCorreoSinEsperar(correoParaVerificar(user.email, enlaceParaVerificar(url, token)));
    },
    expiresIn: DURACION_DE_LOS_ENLACES,
  },
  // Ingreso con Google. Las credenciales se crean en Google Cloud (ver README, "Ingreso con Google").
  // Quien entra por primera vez queda registrado como vecino: es el valor por defecto de `rol`.
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      // Pide elegir la cuenta cada vez, para no entrar con la de otra persona en un dispositivo compartido.
      prompt: "select_account",
    },
  },
  // Cada registro manda un correo, y Gmail permite unos 500 por día: por dirección IP, menos registros
  // que los 3 cada 10 segundos de Better Auth.
  rateLimit: { customRules: { "/sign-up/email": { window: 60, max: 5 } } },
  // Permite que las Server Actions guarden la cookie de sesión. Tiene que ir último.
  plugins: [nextCookies()],
});

export {
  AccesoDenegado,
  obtenerUsuarioConSesion,
  RUTA_INGRESO,
  requerirRol,
  requerirSesion,
  type UsuarioConSesion,
} from "./requerir";
