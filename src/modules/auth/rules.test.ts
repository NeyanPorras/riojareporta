import { describe, expect, it } from "vitest";
import { ROLES } from "@/shared/db/schema";
import { AccesoDenegado, DIGEST_ACCESO_DENEGADO } from "@/shared/auth/acceso-denegado";
import {
  destinoDespuesDeEntrar,
  destinoSegunRol,
  direccionDeIngresoParaVolverA,
  direccionDespuesDeEntrar,
  direccionParaVerificar,
  esPantallaParaVolver,
  inicialDelUsuario,
  mensajeDeErrorDeIngreso,
  RUTA_BANDEJA,
  RUTA_MAPA,
  textosDelError,
} from "./rules";

describe("destinoSegunRol", () => {
  it("un vecino va al mapa", () => {
    expect(destinoSegunRol("vecino")).toBe("/");
    expect(RUTA_MAPA).toBe("/");
  });

  it("un operador va a la bandeja", () => {
    expect(destinoSegunRol("operador")).toBe("/bandeja");
    expect(RUTA_BANDEJA).toBe("/bandeja");
  });

  it("un administrador también va a la bandeja", () => {
    expect(destinoSegunRol("administrador")).toBe("/bandeja");
  });

  it("todos los roles tienen una pantalla de destino", () => {
    for (const rol of ROLES) expect([RUTA_MAPA, RUTA_BANDEJA]).toContain(destinoSegunRol(rol));
  });

  it.each([undefined, null, "", "superusuario", "toString"])(
    "con el rol %j, que no es uno conocido, va al mapa, la pantalla con menos permisos",
    (rol) => {
      expect(destinoSegunRol(rol)).toBe("/");
    },
  );
});

describe("mensajeDeErrorDeIngreso", () => {
  it("sin error no muestra nada", () => {
    expect(mensajeDeErrorDeIngreso(undefined)).toBeNull();
    expect(mensajeDeErrorDeIngreso("")).toBeNull();
  });

  it("explica qué hacer si el correo ya está registrado con contraseña", () => {
    expect(mensajeDeErrorDeIngreso("account_not_linked")).toBe(
      "Ese correo ya tiene una cuenta con contraseña sin verificar. Entrá con tu correo electrónico y, si no sabés la contraseña, elegí una nueva.",
    );
  });

  it("si la persona canceló en Google, la invita a intentar de nuevo", () => {
    expect(mensajeDeErrorDeIngreso("access_denied")).toBe("Cancelaste el ingreso con Google. Podés intentar de nuevo.");
  });

  it.each(["state_mismatch", "invalid_code", "otro_error_cualquiera", "toString"])(
    "con el error %s muestra un mensaje general",
    (codigo) => {
      expect(mensajeDeErrorDeIngreso(codigo)).toBe("No se pudo entrar con Google. Probá de nuevo.");
    },
  );

  it("si llegan varios valores en la dirección, usa el primero", () => {
    expect(mensajeDeErrorDeIngreso(["access_denied", "account_not_linked"])).toBe(
      "Cancelaste el ingreso con Google. Podés intentar de nuevo.",
    );
  });
});

describe("direccionParaVerificar", () => {
  it("lleva al ingreso, y conserva el reclamo del que vino", () => {
    expect(direccionParaVerificar(null)).toBe("/ingreso");
    expect(direccionParaVerificar("/reclamos/12")).toBe("/ingreso?volver=%2Freclamos%2F12");
  });

  it.each(["https://otro-sitio.com", "//otro-sitio.com", "/reclamos/nuevo"])("descarta %s", (volver) => {
    expect(direccionParaVerificar(volver)).toBe("/ingreso");
  });
});

describe("inicialDelUsuario", () => {
  it("usa la primera letra del nombre, en mayúscula", () => {
    expect(inicialDelUsuario("vecina de prueba", "vecina@ejemplo.com")).toBe("V");
    expect(inicialDelUsuario("  ñandú", null)).toBe("Ñ");
    expect(inicialDelUsuario("Ángela", null)).toBe("Á");
  });

  it("si el nombre está vacío, usa la del correo", () => {
    expect(inicialDelUsuario("   ", "operador@ejemplo.com")).toBe("O");
    expect(inicialDelUsuario(null, "operador@ejemplo.com")).toBe("O");
  });

  it("si no hay nombre ni correo, muestra un signo de pregunta", () => {
    expect(inicialDelUsuario("", "")).toBe("?");
    expect(inicialDelUsuario(undefined, undefined)).toBe("?");
  });

  it("no corta una letra que ocupa dos posiciones", () => {
    expect(inicialDelUsuario("😀 Vecina", null)).toBe("😀");
  });
});

describe("textosDelError", () => {
  // En producción, al navegador le llega un `Error` con un mensaje genérico de Next.js y el `digest`.
  const comoLlegaDelServidor = (digest: string) =>
    Object.assign(new Error("An error occurred in the Server Components render."), { digest });

  it("si no tenía permiso, lo dice y no ofrece probar de nuevo (#120)", () => {
    expect(textosDelError(comoLlegaDelServidor(DIGEST_ACCESO_DENEGADO))).toEqual({
      titulo: "No tenés permiso para hacer esto.",
      explicacion: "Puede que hayan cambiado tu rol. Volvé al inicio para seguir desde tu pantalla.",
      sePuedeReintentar: false,
    });
  });

  it("también reconoce el AccesoDenegado original, como llega en desarrollo", () => {
    expect(textosDelError(new AccesoDenegado()).titulo).toBe("No tenés permiso para hacer esto.");
  });

  const generico = {
    titulo: "Algo salió mal",
    explicacion: "No pudimos completar lo que pediste. Probá de nuevo en unos minutos.",
    sePuedeReintentar: true,
  };

  it.each([
    ["otro error del servidor, con su propio digest", comoLlegaDelServidor("1234567890")],
    ["un error con detalles internos", new Error('relation "reclamo" does not exist')],
    // Lo reconoce por el digest, no por el mensaje, que en producción no llega.
    ["un error con el mismo mensaje pero sin el digest", new Error("No tenés permiso para hacer esto.")],
    ["algo que no es un Error, con el digest", { digest: DIGEST_ACCESO_DENEGADO }],
    ["algo que no es un Error", "falló"],
    ["nada", undefined],
  ])("con %s, muestra el mensaje genérico, sin detalles", (_caso, error) => {
    expect(textosDelError(error)).toEqual(generico);
  });
});

describe("volver al reclamo después de entrar (#157)", () => {
  it("se puede volver al detalle de un reclamo", () => {
    for (const ruta of ["/reclamos/1", "/reclamos/12", "/reclamos/2147483647"]) {
      expect(esPantallaParaVolver(ruta)).toBe(true);
    }
  });

  it.each([
    ["una dirección de otro sitio", "https://otro-sitio.com/reclamos/12"],
    ["una dirección que empieza con dos barras", "//otro-sitio.com/reclamos/12"],
    ["una barra invertida", "/\\otro-sitio.com"],
    ["otra pantalla de la app", "/mis-reclamos"],
    ["el nuevo reclamo", "/reclamos/nuevo"],
    ["un reclamo 0", "/reclamos/0"],
    ["algo después del número", "/reclamos/12?x=1"],
    ["una ruta que sale de la carpeta", "/reclamos/12/../../bandeja"],
    ["texto vacío", ""],
    ["nada", undefined],
  ])("no se vuelve a %s", (_, ruta) => {
    expect(esPantallaParaVolver(ruta)).toBe(false);
  });

  it("el enlace del detalle lleva al ingreso con la pantalla para volver", () => {
    expect(direccionDeIngresoParaVolverA("/reclamos/12")).toBe("/ingreso?volver=%2Freclamos%2F12");
  });

  it("después de entrar, el navegador va a /ingreso/continuar con la pantalla para volver, solo si es válida", () => {
    expect(direccionDespuesDeEntrar("/reclamos/12")).toBe("/ingreso/continuar?volver=%2Freclamos%2F12");
    expect(direccionDespuesDeEntrar("https://otro-sitio.com")).toBe("/ingreso/continuar");
    expect(direccionDespuesDeEntrar(null)).toBe("/ingreso/continuar");
  });

  it("el vecino vuelve al reclamo; el operador y el administrador siguen yendo a la bandeja", () => {
    expect(destinoDespuesDeEntrar("vecino", "/reclamos/12")).toBe("/reclamos/12");
    expect(destinoDespuesDeEntrar("operador", "/reclamos/12")).toBe("/bandeja");
    expect(destinoDespuesDeEntrar("administrador", "/reclamos/12")).toBe("/bandeja");
  });

  it("sin pantalla para volver, o con una que no vale, cada uno va a su pantalla principal", () => {
    expect(destinoDespuesDeEntrar("vecino", undefined)).toBe("/");
    expect(destinoDespuesDeEntrar("vecino", "https://otro-sitio.com")).toBe("/");
    expect(destinoDespuesDeEntrar("vecino", "//otro-sitio.com")).toBe("/");
    expect(destinoDespuesDeEntrar("operador", undefined)).toBe("/bandeja");
  });

  it("si el parámetro se repite, usa el primero", () => {
    expect(destinoDespuesDeEntrar("vecino", ["/reclamos/12", "/reclamos/13"])).toBe("/reclamos/12");
    expect(destinoDespuesDeEntrar("vecino", ["https://otro-sitio.com", "/reclamos/13"])).toBe("/");
  });
});
