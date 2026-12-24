import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/shared/db";
import * as schema from "@/shared/db/schema";
import { LARGO_MINIMO_CONTRASENA } from "./contrasena";
import { esNombreVacio } from "./nombre";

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
  databaseHooks: {
    user: {
      update: {
        // El formulario del perfil ya lo avisa, pero a `/api/auth/update-user` se la puede llamar igual (#241).
        before: async ({ name }) => {
          if (typeof name === "string" && esNombreVacio(name)) {
            throw new APIError("BAD_REQUEST", { message: "El nombre no puede estar vacío." });
          }
        },
      },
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
  // Ingreso con correo y contraseña. Al registrarse se abre la sesión enseguida y el usuario queda como vecino.
  // El correo no se verifica, porque la app no envía correos (ver `accountLinking` en `account`).
  emailAndPassword: {
    enabled: true,
    minPasswordLength: LARGO_MINIMO_CONTRASENA,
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
