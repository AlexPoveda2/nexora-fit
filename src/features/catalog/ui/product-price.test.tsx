import { render, screen } from "@testing-library/react";

import type { PackOffer, ProductRef } from "../domain/catalog";

import { ProductPrice } from "./product-price";

const plan: ProductRef = {
  slug: "plan-boxeo",
  priceCop: 160000,
  options: [
    { months: 1, accessDays: 30, priceCop: 25000 },
    { months: 3, accessDays: 90, priceCop: 60000 },
    { months: 12, accessDays: 365, priceCop: 160000 },
  ],
};

it("con varias duraciones anuncia «Desde» la más barata y cuáles hay", () => {
  render(<ProductPrice product={plan} showDurations />);

  expect(screen.getByText("Desde")).toBeInTheDocument();
  expect(screen.getByText("$ 25.000")).toBeInTheDocument();
  expect(screen.getByText("En 1 mes, 3 meses o 1 año")).toBeInTheDocument();
});

it("con una sola duración muestra su precio, sin «Desde» ni la lista", () => {
  render(<ProductPrice product={{ ...plan, options: plan.options.slice(2) }} showDurations />);

  expect(screen.getByText("$ 160.000")).toBeInTheDocument();
  expect(screen.queryByText("Desde")).not.toBeInTheDocument();
  expect(screen.queryByText(/^En /)).not.toBeInTheDocument();
});

it("en el pack, el tachado es el de la misma duración", () => {
  const pack: PackOffer = {
    slug: "pack-completo",
    priceCop: 240000,
    fullPriceCop: 640000,
    options: [
      { months: 1, accessDays: 30, priceCop: 40000, fullPriceCop: 100000 },
      { months: 12, accessDays: 365, priceCop: 240000, fullPriceCop: 640000 },
    ],
  };
  render(<ProductPrice product={pack} />);

  expect(screen.getByText("$ 100.000").tagName).toBe("S");
  expect(screen.getByText("$ 40.000")).toBeInTheDocument();
  expect(screen.queryByText("$ 640.000")).not.toBeInTheDocument();
});
