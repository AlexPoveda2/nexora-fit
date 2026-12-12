import { render, screen, within } from "@testing-library/react";

import { Footer } from "./footer";

it("muestra los enlaces legales, Instagram, acceder y el año", () => {
  render(<Footer />);

  expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute(
    "href",
    "https://instagram.com/nexorafit",
  );
  expect(screen.getByRole("link", { name: "Términos" })).toHaveAttribute("href", "/terminos");
  expect(screen.getByRole("link", { name: "Privacidad" })).toHaveAttribute("href", "/privacidad");
  expect(screen.getByRole("link", { name: "Reembolsos" })).toHaveAttribute("href", "/reembolsos");
  expect(screen.getByRole("link", { name: "Aviso de salud" })).toHaveAttribute(
    "href",
    "/aviso-salud",
  );
  expect(screen.getByRole("link", { name: "Ya tengo código" })).toHaveAttribute("href", "/acceder");
  expect(screen.getByText(`© ${new Date().getFullYear()} Nexora Fit`)).toBeInTheDocument();
});

it("cada enlace es un objetivo táctil de 44 px", () => {
  render(<Footer />);

  for (const link of screen.getAllByRole("link")) {
    expect(link.className).toContain("min-h-11");
  }
});

it("enlaza las secciones de la landing desde cualquier página", () => {
  render(<Footer />);

  const sections = screen.getByRole("navigation", { name: "Secciones" });
  expect(screen.getByText("Nexora Fit", { selector: "p" })).toBeInTheDocument();
  expect(within(sections).getByRole("link", { name: "Precios" })).toHaveAttribute(
    "href",
    "/#precios",
  );
  expect(within(sections).getAllByRole("link")).toHaveLength(6);
});

it("en su variante legal (/acceder) deja solo la franja legal, sin la marca ni las secciones", () => {
  render(<Footer variant="legal" />);

  expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();
  expect(screen.queryByText("Nexora Fit", { selector: "p" })).not.toBeInTheDocument();
  const legal = screen.getByRole("navigation", { name: "Legal" });
  expect(
    within(legal)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Términos", "Privacidad", "Reembolsos", "Aviso de salud", "Instagram"]);
  expect(screen.getByText(`© ${new Date().getFullYear()} Nexora Fit`)).toBeInTheDocument();
});
