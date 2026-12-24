import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { sampleCatalog, samplePublicPlan } from "@/test/fakes/fake-catalog-repository";

import { PlanCatalog } from "./plan-catalog";

const boxeo = sampleCatalog.plans[0]!;

it("muestra el deporte con su conteo de videos, el nivel Básico y la compra", () => {
  render(<PlanCatalog offers={[{ plan: boxeo, details: samplePublicPlan }]} />);

  expect(screen.getByRole("heading", { level: 2, name: "Elige tu deporte" })).toBeInTheDocument();
  const card = screen.getByRole("article");
  expect(within(card).getByRole("heading", { level: 3, name: "Boxeo" })).toBeInTheDocument();
  expect(within(card).getByText("2 videos")).toBeInTheDocument();
  expect(within(card).getByText("2 videos de técnica")).toBeInTheDocument();
  expect(within(card).getByText("Dominas los fundamentos de boxeo.")).toBeInTheDocument();
  expect(within(card).getByText("3 sesiones por semana")).toBeInTheDocument();
  expect(within(card).getByText("Necesitas: Guantes, Vendas.")).toBeInTheDocument();
  expect(within(card).getByText("Elige Básico o Intermedio")).toBeInTheDocument();

  const buy = within(card).getByRole("link", { name: "Quiero este plan de Boxeo" });
  expect(buy).toHaveAttribute("href", "/checkout/plan-boxeo?nivel=basico");
  expect(buy).toHaveAttribute("data-variant", "cta");
  expect(within(card).getByRole("link", { name: "Ver el plan completo de Boxeo" })).toHaveAttribute(
    "href",
    "/planes/boxeo",
  );
});

it("cambia a Intermedio con el selector de nivel y la compra lleva ese nivel (NIV-1)", async () => {
  const user = userEvent.setup();
  render(<PlanCatalog offers={[{ plan: boxeo, details: samplePublicPlan }]} />);

  const group = screen.getByRole("group", { name: "Nivel de Boxeo" });
  const basic = within(group).getByRole("button", { name: "Básico" });
  const intermediate = within(group).getByRole("button", { name: "Intermedio" });
  expect(basic).toHaveAttribute("aria-pressed", "true");
  expect(intermediate).toHaveAttribute("aria-pressed", "false");

  await user.click(intermediate);

  expect(intermediate).toHaveAttribute("aria-pressed", "true");
  expect(basic).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText("Avanzas al siguiente nivel de boxeo.")).toBeInTheDocument();
  expect(screen.getByText("4 sesiones por semana")).toBeInTheDocument();
  expect(screen.getByText("60 min por sesión")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Quiero este plan de Boxeo" })).toHaveAttribute(
    "href",
    "/checkout/plan-boxeo?nivel=intermedio",
  );
});

it("sin la página del plan, la tarjeta queda sin selector ni conteo, pero se puede comprar", () => {
  render(<PlanCatalog offers={[{ plan: boxeo, details: null }]} />);

  expect(screen.queryByRole("group")).not.toBeInTheDocument();
  expect(screen.queryByText(/videos?$/)).not.toBeInTheDocument();
  // Sin niveles a la vista, el checkout cotiza el de por defecto (Básico) y allí se elige.
  expect(screen.getByRole("link", { name: "Quiero este plan de Boxeo" })).toHaveAttribute(
    "href",
    "/checkout/plan-boxeo",
  );
});

it("un plan sin producto activo no se puede comprar", () => {
  render(<PlanCatalog offers={[{ plan: { ...boxeo, product: null }, details: null }]} />);

  expect(screen.getByText("Pronto a la venta")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Quiero este plan/ })).not.toBeInTheDocument();
});

it("sin planes no muestra la sección", () => {
  const { container } = render(<PlanCatalog offers={[]} />);
  expect(container).toBeEmptyDOMElement();
});
