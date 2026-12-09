import { createAuthClient } from "better-auth/react";

// Cliente de Better Auth para los componentes del navegador ("use client").
// Llama a la ruta /api/auth de la misma app, así que no necesita la dirección.
export const authClient = createAuthClient();
