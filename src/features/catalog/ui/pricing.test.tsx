import { render, screen, within } from "@testing-library/react";

import { sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import { Pricing } from "./pricing";

const plans = sampleCatalog.plans;
const pack = sampleCatalog.pack;

it("compara un deporte con el pack; solo el pack se compra desde aquí", () => {
  render(<Pricing plans={plans} pack={pack} />);

  expect(
    screen.getByRole("heading", { level: 2, name: "Un pago. Acceso al instante." }),
  ).toBeInTheDocument();
  const [single, packCard] = screen
    .getAllByRole("listitem")
    .filter((item) => within(item).queryByRole("heading", { level: 3 }));
  expect(within(single!).getByText("$ 160.000")).toBeInTheDocument();
  expect(within(single!).queryByText("Desde")).not.toBeInTheDocument();
  expect(within(single!).getByRole("link", { name: "Elegir mi deporte" })).toHaveAttribute(
    "data-variant",
    "outline",
  );

  expect(within(packCard!).getByText("Mejor opción")).toBeInTheDocument();
  expect(within(packCard!).getByText("$ 240.000")).toBeInTheDocument();
  const buy = within(packCard!).getByRole("link", { name: "Comprar pack completo" });
  expect(buy).toHaveAttribute("href", "/checkout/pack-completo");
  // Nunca rojo sobre rojo: el botón del pack es el `default` en oscuro.
  expect(buy).toHaveAttribute("data-variant", "default");
  expect(within(packCard!).getByRole("link", { name: "Qué incluye el pack" })).toHaveAttribute(
    "href",
    "/pack-completo",
  );
  expect(screen.queryAllByRole("link").filter((link) => link.dataset.variant === "cta")).toEqual(
    [],
  );
});

it("dice «Desde» si los deportes no cuestan lo mismo", () => {
  const cheaper = {
    ...plans[0]!,
    slug: "running",
    product: {
      slug: "plan-running",
      priceCop: 120000,
      options: [{ months: 12, accessDays: 365, priceCop: 120000 }],
    },
  };
  render(<Pricing plans={[...plans, cheaper]} pack={null} />);

  expect(screen.getByText("Desde")).toBeInTheDocument();
  expect(screen.getByText("$ 120.000")).toBeInTheDocument();
  expect(screen.queryByText("Mejor opción")).not.toBeInTheDocument();
});

it("sin nada a la venta no muestra la sección", () => {
  const { container } = render(<Pricing plans={[{ ...plans[0]!, product: null }]} pack={null} />);
  expect(container).toBeEmptyDOMElement();
});
