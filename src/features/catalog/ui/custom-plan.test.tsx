import { render, screen, within } from "@testing-library/react";

import { sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import { CustomPlan } from "./custom-plan";

const offer = sampleCatalog.directAccess!;

it("muestra los 3 pasos con los precios de la API y un solo botón rojo", () => {
  render(<CustomPlan offer={offer} plans={sampleCatalog.plans} />);

  expect(
    screen.getByRole("heading", { level: 2, name: "¿Quieres algo a tu medida?" }),
  ).toBeInTheDocument();
  const steps = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(steps.map((step) => within(step).getByRole("heading", { level: 3 }).textContent)).toEqual([
    "Plan general",
    "Chat directo",
    "Plan personalizado",
  ]);
  expect(within(steps[0]!).getByText("$ 160.000")).toBeInTheDocument();
  expect(within(steps[1]!).getByText("$ 80.000")).toBeInTheDocument();
  expect(within(steps[1]!).getByText(/^30 días para hablar conmigo/)).toBeInTheDocument();
  // El plan personalizado no tiene precio público.
  expect(within(steps[2]!).queryByText(/\$/)).not.toBeInTheDocument();

  const cta = screen.getByRole("link", { name: "Hablar con Sam" });
  expect(cta).toHaveAttribute("href", "/acceso-directo");
  expect(cta).toHaveAttribute("data-variant", "cta");
});

it("sin planes a la venta, el plan general va sin precio", () => {
  render(<CustomPlan offer={offer} plans={[{ ...sampleCatalog.plans[0]!, product: null }]} />);

  const [general] = within(screen.getByRole("list")).getAllByRole("listitem");
  expect(within(general!).queryByText(/\$/)).not.toBeInTheDocument();
});
