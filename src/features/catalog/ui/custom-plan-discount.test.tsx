import { render, screen } from "@testing-library/react";

import { CustomPlanDiscount } from "./custom-plan-discount";

it("explica el descuento del plan personalizado sin ofrecer un botón de compra", () => {
  render(<CustomPlanDiscount />);

  expect(screen.getByRole("heading", { name: "Tu plan personalizado" })).toBeInTheDocument();
  expect(screen.getByText(/ya descontado/)).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
