import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/shared/auth";

// Única ruta de API de la app: la que exige Better Auth (ver docs/arquitectura.md, sección 3).
export const { GET, POST } = toNextJsHandler(auth);
