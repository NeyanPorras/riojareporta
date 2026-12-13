import { comprobarClaveDeProduccion } from "@/shared/auth/clave";

// Se corre al arrancar el servidor, desde `register` (`instrumentation.ts`). Si la clave de Better
// Auth es la de `.env.example` en producción, el servidor no arranca (#170). Next.js no termina el
// proceso si `register` lanza un error: deja el servidor prendido y responde 500 a todo. Por eso se
// muestra el mensaje y se termina el proceso acá.
try {
  comprobarClaveDeProduccion(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
