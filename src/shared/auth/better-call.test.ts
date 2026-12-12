import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Los tests de integración firman la cookie de sesión con `serializeSignedCookie`, de `better-call`,
// la biblioteca que usa Better Auth para sus rutas. Por eso figura en `devDependencies` (#110), con
// la misma versión que pide `better-auth`: si fuera otra, los tests firmarían la cookie con un
// código distinto del que la lee la app.
function leerPackageJson(...carpetas: string[]) {
  return JSON.parse(readFileSync(join(process.cwd(), ...carpetas, "package.json"), "utf8"));
}

describe("better-call", () => {
  it("figura en devDependencies con la misma versión que pide better-auth", () => {
    const propio = leerPackageJson();
    const deBetterAuth = leerPackageJson("node_modules", "better-auth");

    // Al actualizar better-auth, poner en package.json la versión de better-call que pide la nueva.
    expect(propio.devDependencies["better-call"]).toBe(deBetterAuth.dependencies["better-call"]);
  });
});
