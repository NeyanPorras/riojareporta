// URL de la base de tests: una base aparte, en el mismo servidor que la de desarrollo,
// que los tests de integración pueden vaciar sin miedo.

// Acepta `process.env` tal cual: solo se leen estas dos variables.
type Variables = { DATABASE_URL?: string; TEST_DATABASE_URL?: string; [nombre: string]: string | undefined };

// Solo minúsculas, números y guiones bajos: el nombre se escribe dentro de
// `drop database` y `create database`, que no aceptan parámetros.
const NOMBRE_VALIDO = /^[a-z0-9_]+_test$/;

export function nombreDeBase(url: string): string {
  return decodeURIComponent(new URL(url).pathname.slice(1));
}

// Usa TEST_DATABASE_URL si está definida (por ejemplo, en GitHub Actions); si no, agrega
// `_test` al nombre de la base de DATABASE_URL.
export function urlBaseDeTests(variables: Variables): string {
  let url = variables.TEST_DATABASE_URL;
  if (!url) {
    if (!variables.DATABASE_URL) {
      throw new Error(
        "Falta la variable DATABASE_URL. Copiá `.env.example` a `.env` (ver la sección Desarrollo local del README).",
      );
    }
    const derivada = new URL(variables.DATABASE_URL);
    derivada.pathname = `/${nombreDeBase(variables.DATABASE_URL)}_test`;
    url = derivada.toString();
  }

  const nombre = nombreDeBase(url);
  if (!NOMBRE_VALIDO.test(nombre)) {
    throw new Error(
      `La base de tests debe terminar en "_test" y usar solo minúsculas, números y guiones bajos (se recibió "${nombre}"). Los tests la borran entera: así nunca se usa una base con datos reales.`,
    );
  }
  return url;
}

// Mismo servidor, base `postgres`: desde ahí se crean y se borran las demás bases.
export function urlDeMantenimiento(url: string): string {
  const mantenimiento = new URL(url);
  mantenimiento.pathname = "/postgres";
  return mantenimiento.toString();
}
