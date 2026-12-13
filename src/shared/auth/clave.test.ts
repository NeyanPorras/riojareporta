import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLAVE_DE_EJEMPLO, comprobarClaveDeProduccion, MENSAJE_CLAVE_DE_EJEMPLO } from "./clave";

describe("comprobarClaveDeProduccion (#170)", () => {
  it("es la misma clave que está en .env.example", () => {
    const ejemplo = readFileSync(".env.example", "utf8");
    // Compara líneas enteras, sin armar una regex: una clave con `+` o `/` la rompería.
    expect(ejemplo.split(/\r?\n/)).toContain(`BETTER_AUTH_SECRET=${CLAVE_DE_EJEMPLO}`);
  });

  it("en producción, con la clave de .env.example, no deja arrancar y dice qué hacer", () => {
    expect(() => comprobarClaveDeProduccion({ NODE_ENV: "production", BETTER_AUTH_SECRET: CLAVE_DE_EJEMPLO })).toThrow(
      MENSAJE_CLAVE_DE_EJEMPLO,
    );
    expect(MENSAJE_CLAVE_DE_EJEMPLO).toContain("openssl rand -base64 32");
    expect(MENSAJE_CLAVE_DE_EJEMPLO).toContain('"Publicar la app" en el README');
  });

  it("también la reconoce con espacios alrededor", () => {
    expect(() =>
      comprobarClaveDeProduccion({ NODE_ENV: "production", BETTER_AUTH_SECRET: ` ${CLAVE_DE_EJEMPLO}\n` }),
    ).toThrow(MENSAJE_CLAVE_DE_EJEMPLO);
  });

  it("en producción, con una clave propia, deja arrancar", () => {
    expect(() =>
      comprobarClaveDeProduccion({ NODE_ENV: "production", BETTER_AUTH_SECRET: "una-clave-propia-generada-con-openssl" }),
    ).not.toThrow();
  });

  it.each(["development", "test"])("en %s, la clave de .env.example sigue sirviendo", (entorno) => {
    expect(() => comprobarClaveDeProduccion({ NODE_ENV: entorno, BETTER_AUTH_SECRET: CLAVE_DE_EJEMPLO })).not.toThrow();
  });
});
