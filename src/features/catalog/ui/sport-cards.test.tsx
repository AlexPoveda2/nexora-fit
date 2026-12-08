import { render, screen, within } from "@testing-library/react";

import { sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import type { PlanSummary } from "../domain/catalog";
import { SportCards } from "./sport-cards";

const boxeo = sampleCatalog.plans[0]!;

it("muestra cada deporte con sus niveles y su precio, y lleva a su página", () => {
  render(<SportCards plans={[boxeo]} />);

  const section = screen.getByRole("region", { name: "Elige tu plan" });
  expect(section).toHaveAttribute("id", "deportes");
  const card = within(section).getByRole("article");
  expect(within(card).getByRole("link", { name: "Boxeo" })).toHaveAttribute(
    "href",
    "/planes/boxeo",
  );
  expect(within(card).getByText("Básico + Intermedio")).toBeInTheDocument();
  expect(within(card).getByText("$ 160.000")).toBeInTheDocument();
});

it("toda la tarjeta tiene un solo enlace", () => {
  render(<SportCards plans={[boxeo]} />);

  expect(within(screen.getByRole("article")).getAllByRole("link")).toHaveLength(1);
});

it("un plan sin producto activo se muestra sin precio", () => {
  const plan: PlanSummary = { ...boxeo, product: null };
  render(<SportCards plans={[plan]} />);

  expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  expect(screen.getByText("Pronto a la venta")).toBeInTheDocument();
});

it("sin planes no muestra la sección", () => {
  const { container } = render(<SportCards plans={[]} />);

  expect(container).toBeEmptyDOMElement();
});

it("sin foto la tarjeta es compacta: no deja un bloque de imagen vacío", () => {
  render(<SportCards plans={[{ ...boxeo, imageUrl: null }]} />);

  const card = screen.getByRole("article");
  expect(card.querySelector("img")).toBeNull();
  expect(card.querySelector(".aspect-4\\/5")).toBeNull();
});

it("con foto reserva la proporción 4:5 antes de cargarla", () => {
  const imageUrl = "https://img.nexorafit.com/boxeo.jpg";
  render(<SportCards plans={[{ ...boxeo, imageUrl }]} />);

  const img = screen.getByRole("article").querySelector("img");
  expect(img).toHaveAttribute("src", imageUrl);
  expect(img?.parentElement).toHaveClass("aspect-4/5");
});

it("acepta otro título (en /pack-completo)", () => {
  render(<SportCards plans={[boxeo]} title="Los deportes del pack" />);

  expect(screen.getByRole("region", { name: "Los deportes del pack" })).toBeInTheDocument();
});

it("sin precios (en /pack-completo) no muestra el precio ni «Pronto a la venta»", () => {
  const sinProducto: PlanSummary = { ...boxeo, slug: "running", name: "Running", product: null };
  render(<SportCards plans={[boxeo, sinProducto]} showPrices={false} />);

  expect(screen.queryByText("$ 160.000")).not.toBeInTheDocument();
  expect(screen.queryByText("Pronto a la venta")).not.toBeInTheDocument();
  expect(screen.getAllByRole("article")).toHaveLength(2);
});
