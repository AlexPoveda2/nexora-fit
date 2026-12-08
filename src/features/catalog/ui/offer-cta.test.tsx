import { render, screen } from "@testing-library/react";

import { sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import { OfferCta } from "./offer-cta";

const pack = sampleCatalog.pack!;

it("repite el precio y lleva al checkout del producto con un solo botón rojo", () => {
  render(
    <OfferCta
      title="Empieza hoy con todo"
      product={pack}
      beforeCop={pack.fullPriceCop}
      action="Comprar pack completo"
    />,
  );

  expect(screen.getByRole("region", { name: "Empieza hoy con todo" })).toBeInTheDocument();
  expect(screen.getByText("$ 640.000").tagName).toBe("S");
  expect(screen.getByText("$ 240.000")).toBeInTheDocument();
  const buy = screen.getByRole("link", { name: "Comprar pack completo" });
  expect(buy).toHaveAttribute("href", "/checkout/pack-completo");
  expect(buy).toHaveAttribute("data-variant", "cta");
});

it("sin precio tachado muestra solo el precio", () => {
  render(
    <OfferCta
      title="Hablemos de tu plan"
      product={sampleCatalog.directAccess!}
      action="Comprar acceso directo"
    />,
  );

  expect(screen.getByText("$ 80.000")).toBeInTheDocument();
  expect(document.querySelector("s")).toBeNull();
});
