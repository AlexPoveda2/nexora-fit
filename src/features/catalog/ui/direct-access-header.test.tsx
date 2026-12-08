import { render, screen } from "@testing-library/react";

import { sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import { DirectAccessHeader } from "./direct-access-header";

it("muestra los días y el precio de la API y lleva al checkout", () => {
  render(<DirectAccessHeader offer={sampleCatalog.directAccess!} />);

  expect(screen.getByRole("heading", { level: 1, name: "Acceso directo" })).toBeInTheDocument();
  expect(
    screen.getByText(/^30 días de chat directo conmigo para armar tu plan\./),
  ).toBeInTheDocument();
  expect(screen.getByText("$ 80.000")).toBeInTheDocument();
  const buy = screen.getByRole("link", { name: "Comprar acceso directo" });
  expect(buy).toHaveAttribute("href", "/checkout/acceso-directo");
  expect(buy).toHaveAttribute("data-variant", "cta");
});

it("sin oferta no muestra precio ni botón; «Pronto a la venta» solo si está inactivo", () => {
  const { rerender } = render(<DirectAccessHeader offer={null} />);

  expect(screen.getByRole("heading", { level: 1, name: "Acceso directo" })).toBeInTheDocument();
  expect(screen.getByText(/^Chat directo conmigo para armar tu plan\./)).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.queryByText("Pronto a la venta")).not.toBeInTheDocument();

  rerender(<DirectAccessHeader offer={null} comingSoon />);
  expect(screen.getByText("Pronto a la venta")).toBeInTheDocument();
});
