import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import { FakeProductsRepository } from "@/test/fakes/fake-products-repository";
import { renderWithContainer } from "@/test/render";

import { LevelUpDiscountCard } from "./level-up-discount-card";

afterEach(() => toast.dismiss());

function setup(products = new FakeProductsRepository()) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <LevelUpDiscountCard />
      <Toaster />
    </>,
    { products },
  );
  const card = () => within(screen.getByRole("region", { name: "Descuento por subir de nivel" }));
  return { user, products, card };
}

it("muestra el porcentaje actual y a quién le aplica (NIV-4)", async () => {
  const { card } = setup();

  expect(await card().findByLabelText("Porcentaje")).toHaveValue("20");
  expect(card().getByText(/compró el Básico de un deporte/)).toBeInTheDocument();
  expect(card().getByText(/Pack Básico lo tiene en el Pack Intermedio/)).toBeInTheDocument();
});

it("guarda otro porcentaje y lo confirma", async () => {
  const { user, products, card } = setup();

  const input = await card().findByLabelText("Porcentaje");
  await user.clear(input);
  await user.type(input, "35");
  await user.click(card().getByRole("button", { name: "Guardar descuento" }));

  expect(await screen.findByText("Descuento por subir de nivel: 35 %")).toBeInTheDocument();
  expect(products.callsTo("updateSettings")).toEqual([[{ levelUpDiscountPct: 35 }]]);
  expect(input).toHaveValue("35");
});

it("0 % lo apaga", async () => {
  const { user, card } = setup();

  const input = await card().findByLabelText("Porcentaje");
  await user.clear(input);
  await user.type(input, "0");
  await user.click(card().getByRole("button", { name: "Guardar descuento" }));

  expect(await screen.findByText("Descuento por subir de nivel apagado")).toBeInTheDocument();
});

it("fuera de 0 a 90 marca el campo y no llama a la API; al corregirlo se quita el error", async () => {
  const { user, products, card } = setup();

  const input = await card().findByLabelText("Porcentaje");
  await user.clear(input);
  await user.type(input, "95");
  await user.click(card().getByRole("button", { name: "Guardar descuento" }));

  expect(await card().findByText("Escribe un número entero de 0 a 90.")).toBeInTheDocument();
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveFocus();
  expect(products.callsTo("updateSettings")).toEqual([]);

  await user.type(input, "{backspace}");
  expect(card().queryByText("Escribe un número entero de 0 a 90.")).not.toBeInTheDocument();
});

it("si la API falla por otra razón, muestra el error y conserva lo escrito", async () => {
  const products = new FakeProductsRepository({
    errors: { updateSettings: [new AppError("NETWORK_ERROR", 0)] },
  });
  const { user, card } = setup(products);

  const input = await card().findByLabelText("Porcentaje");
  await user.clear(input);
  await user.type(input, "30");
  await user.click(card().getByRole("button", { name: "Guardar descuento" }));

  await waitFor(() => expect(card().getByRole("alert")).toBeInTheDocument());
  expect(input).not.toHaveAttribute("aria-invalid");
  expect(input).toHaveValue("30");
});

it("si no carga, ofrece reintentar", async () => {
  const products = new FakeProductsRepository({
    errors: { settings: [new AppError("FORBIDDEN", 403)] },
  });
  const { user, card } = setup(products);

  await user.click(await card().findByRole("button", { name: /Reintentar/ }));

  expect(await card().findByLabelText("Porcentaje")).toHaveValue("20");
});
