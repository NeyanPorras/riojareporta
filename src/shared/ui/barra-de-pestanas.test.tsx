// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// La ruta actual la da Next.js; acá se elige en cada test. `next/link` se reemplaza por un enlace
// común: fuera de la app no hay router.
let rutaActual = "/";
vi.mock("next/navigation", () => ({ usePathname: () => rutaActual }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { BarraDePestanas } = await import("./barra-de-pestanas");

afterEach(cleanup);

const PESTANAS = [
  { nombre: "Mapa", href: "/" },
  { nombre: "Mis reclamos", href: "/mis-reclamos" },
  { nombre: "Perfil", href: "/perfil" },
];

describe("BarraDePestanas", () => {
  it("es una navegación con nombre, con un enlace por pestaña, en orden", () => {
    render(<BarraDePestanas pestanas={PESTANAS} etiqueta="Secciones" />);

    const barra = screen.getByRole("navigation", { name: "Secciones" });
    const enlaces = within(barra).getAllByRole("link");
    expect(enlaces.map((enlace) => [enlace.textContent, enlace.getAttribute("href")])).toEqual([
      ["Mapa", "/"],
      ["Mis reclamos", "/mis-reclamos"],
      ["Perfil", "/perfil"],
    ]);
  });

  it.each([
    ["/", "Mapa"],
    ["/mis-reclamos", "Mis reclamos"],
    ["/perfil", "Perfil"],
  ])("en %s marca la pestaña %s, y solo esa", (ruta, nombre) => {
    rutaActual = ruta;
    render(<BarraDePestanas pestanas={PESTANAS} etiqueta="Secciones" />);

    const actuales = screen.getAllByRole("link").filter((enlace) => enlace.getAttribute("aria-current") === "page");
    expect(actuales.map((enlace) => enlace.textContent)).toEqual([nombre]);
  });

  it("el ícono de una pestaña no cambia su nombre", () => {
    render(<BarraDePestanas pestanas={[{ nombre: "Mapa", href: "/", icono: <svg data-testid="icono" /> }]} etiqueta="Secciones" />);

    const enlace = screen.getByRole("link", { name: "Mapa" });
    expect(within(enlace).getByTestId("icono").parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("en una pantalla que no es de ninguna pestaña, no marca ninguna", () => {
    rutaActual = "/mis-reclamos/12";
    render(<BarraDePestanas pestanas={PESTANAS} etiqueta="Secciones" />);

    expect(screen.getAllByRole("link").filter((enlace) => enlace.hasAttribute("aria-current"))).toEqual([]);
  });
});
