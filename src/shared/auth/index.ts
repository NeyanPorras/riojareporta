import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/shared/db";
import * as schema from "@/shared/db/schema";

// Configuración de Better Auth. Usa las tablas de `shared/db/schema.ts`, con nombres en castellano,
// así que se le indica cómo se llama cada tabla y cada campo (ver docs/arquitectura.md, "Tablas de Better Auth").
// La clave y la URL se toman de BETTER_AUTH_SECRET y BETTER_AUTH_URL (ver `.env.example`).
// Los métodos de ingreso se agregan en A2 (Google) y A3 (correo electrónico).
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
  // Permite que las Server Actions guarden la cookie de sesión. Tiene que ir último.
  plugins: [nextCookies()],
});
