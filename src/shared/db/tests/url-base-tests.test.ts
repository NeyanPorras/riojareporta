import { describe, expect, it } from "vitest";
import { nombreDeBase, urlBaseDeTests, urlDeMantenimiento } from "./url-base-tests";

const URL_DESARROLLO = "postgres://usuario:clave@localhost:5432/riojareporta";

describe("urlBaseDeTests", () => {
  it("arma la base de tests agregando _test al nombre de la de DATABASE_URL", () => {
    expect(urlBaseDeTests({ DATABASE_URL: URL_DESARROLLO })).toBe(
      "postgres://usuario:clave@localhost:5432/riojareporta_test",
    );
  });

  it("conserva los parámetros de DATABASE_URL", () => {
    expect(urlBaseDeTests({ DATABASE_URL: `${URL_DESARROLLO}?sslmode=disable` })).toBe(
      "postgres://usuario:clave@localhost:5432/riojareporta_test?sslmode=disable",
    );
  });

  it("usa TEST_DATABASE_URL si está definida", () => {
    const url = "postgres://ci:ci@db:5432/ci_test";
    expect(urlBaseDeTests({ DATABASE_URL: URL_DESARROLLO, TEST_DATABASE_URL: url })).toBe(url);
  });

  it("falla si no hay ninguna de las dos variables", () => {
    expect(() => urlBaseDeTests({})).toThrow("Falta la variable DATABASE_URL");
  });

  it("rechaza una base cuyo nombre no termina en _test, para proteger los datos reales", () => {
    expect(() => urlBaseDeTests({ TEST_DATABASE_URL: URL_DESARROLLO })).toThrow(
      'La base de tests debe terminar en "_test"',
    );
  });

  it("rechaza nombres con caracteres que habría que escapar", () => {
    expect(() =>
      urlBaseDeTests({ TEST_DATABASE_URL: 'postgres://u:c@localhost/x"; drop table area; --_test' }),
    ).toThrow('La base de tests debe terminar en "_test"');
  });
});

describe("nombreDeBase", () => {
  it("devuelve el nombre de la base de una URL de conexión", () => {
    expect(nombreDeBase(URL_DESARROLLO)).toBe("riojareporta");
  });
});

describe("urlDeMantenimiento", () => {
  it("apunta al mismo servidor, a la base de mantenimiento postgres", () => {
    expect(urlDeMantenimiento(`${URL_DESARROLLO}_test`)).toBe(
      "postgres://usuario:clave@localhost:5432/postgres",
    );
  });
});
