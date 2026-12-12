import { render, screen } from "@testing-library/react";

import { Hero } from "./hero";

it("da la bienvenida y lleva a los planes y a cómo funciona", () => {
  render(<Hero />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Hola, querido atleta" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Entrena online · donde estés")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("href", "/#deportes");
  expect(screen.getByRole("link", { name: "Cómo funciona" })).toHaveAttribute(
    "href",
    "/#como-funciona",
  );
});

it("solo 'Ver planes' es rojo: un botón de compra por bloque", () => {
  render(<Hero />);

  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("data-variant", "cta");
  expect(screen.getByRole("link", { name: "Cómo funciona" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
});
