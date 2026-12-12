import { render, screen } from "@testing-library/react";

import { PriceTag } from "./price-tag";

it("muestra el precio en pesos sin decimales", () => {
  render(<PriceTag priceCop={160000} />);

  expect(screen.getByText("$ 160.000")).toBeInTheDocument();
});

it("el precio tachado se anuncia como 'Antes' y no solo con el estilo", () => {
  const { container } = render(<PriceTag priceCop={240000} beforeCop={640000} />);

  expect(container.querySelector("s")).toHaveTextContent("$ 640.000");
  expect(container.firstChild).toHaveTextContent(
    /^Antes \$ 640\.000, ahora \$ 240\.000 Ahorra 62 %$/,
  );
});

it("conserva el tamaño y el color del precio (tailwind-merge no los mezcla)", () => {
  render(<PriceTag priceCop={160000} size="sm" />);

  expect(screen.getByText("$ 160.000")).toHaveClass("text-display-3", "text-price");
});

it("con tachado muestra la insignia «Ahorra X %» redondeada hacia abajo", () => {
  render(<PriceTag priceCop={240000} beforeCop={640000} />);

  const badge = screen.getByText("Ahorra 62 %");
  expect(badge).toHaveAttribute("data-variant", "cta");
  expect(badge).toHaveClass("bg-cta");
});

it("sin tachado, o sin ahorro, no hay insignia", () => {
  const { rerender } = render(<PriceTag priceCop={160000} />);
  expect(screen.queryByText(/Ahorra/)).not.toBeInTheDocument();

  rerender(<PriceTag priceCop={160000} beforeCop={160000} />);
  expect(screen.queryByText(/Ahorra/)).not.toBeInTheDocument();
});

it("no tacha un precio anterior que no es mayor: no hay descuento falso", () => {
  const { container } = render(<PriceTag priceCop={250000} beforeCop={240000} />);

  expect(container.querySelector("s")).toBeNull();
  expect(container.firstChild).toHaveTextContent(/^\$ 250\.000$/);
});

it("sobre la sección roja la insignia va blanca con texto rojo", () => {
  render(<PriceTag priceCop={240000} beforeCop={640000} tone="on-cta" />);

  const badge = screen.getByText("Ahorra 62 %");
  expect(badge).toHaveClass("bg-cta-foreground", "text-cta");
  expect(badge).not.toHaveClass("bg-cta");
});

it("con «Desde» lo dice antes del tachado y del precio", () => {
  render(<PriceTag priceCop={40_000} beforeCop={100_000} from />);

  expect(screen.getByRole("paragraph")).toHaveTextContent(
    /^Desde\s*Antes \$\s100\.000, ahora \$\s40\.000/,
  );
});
