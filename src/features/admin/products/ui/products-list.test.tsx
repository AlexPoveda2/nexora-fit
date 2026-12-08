import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import { FakeProductsRepository } from "@/test/fakes/fake-products-repository";
import { renderWithContainer } from "@/test/render";

import { PRICE_RANGE_MESSAGE } from "../domain/product";

import { ProductsList } from "./products-list";

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});
afterEach(() => toast.dismiss());

function setup(products = new FakeProductsRepository()) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <ProductsList />
      <Toaster />
    </>,
    { products },
  );
  return { user, products };
}

// La lista se pinta dos veces (tarjetas en celular, tabla desde md): jsdom muestra las dos.
async function openEditor(user: ReturnType<typeof userEvent.setup>, name: string) {
  const [button] = await screen.findAllByRole("button", { name: `Editar ${name}` });
  await user.click(button!);
  return screen.getByRole("dialog", { name: `Editar ${name}` });
}

it("lista los productos con tipo, precio, duración y estado", async () => {
  setup();

  const table = await screen.findByRole("table");
  const row = within(table).getByRole("row", { name: /Plan Calistenia/ });
  expect(within(row).getByText("Plan")).toBeInTheDocument();
  expect(within(row).getByText(/160\.000/)).toBeInTheDocument();
  expect(within(row).getByText("365 días")).toBeInTheDocument();
  expect(within(row).getByText("Inactivo")).toBeInTheDocument();
  const direct = within(table).getByRole("row", { name: /Acceso directo/ });
  expect(within(direct).getByText("30 días")).toBeInTheDocument();
});

it("cambia el precio y la duración tras confirmar", async () => {
  const { user, products } = setup();
  const dialog = await openEditor(user, "Plan Boxeo");

  const price = within(dialog).getByLabelText("Precio (COP)");
  await user.clear(price);
  await user.type(price, "180.000");
  expect(within(dialog).getByText(/Se cobra \$\s180\.000\./)).toBeInTheDocument();
  const days = within(dialog).getByLabelText("Duración del acceso (días)");
  await user.clear(days);
  await user.type(days, "30");
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));

  const confirm = screen.getByRole("alertdialog", { name: "¿Cambiar Plan Boxeo?" });
  expect(within(confirm).getByText(/Precio: \$\s160\.000 → \$\s180\.000/)).toBeInTheDocument();
  expect(within(confirm).getByText("Duración: 365 días → 30 días")).toBeInTheDocument();
  expect(products.callsTo("update")).toEqual([]);
  await user.click(within(confirm).getByRole("button", { name: "Guardar cambios" }));

  expect(await screen.findByText("Plan Boxeo actualizado")).toBeInTheDocument();
  expect(products.callsTo("update")).toEqual([["p-boxeo", { priceCop: 180_000, accessDays: 30 }]]);
  // Después de guardar vuelve a pedir la lista (por si otro admin cambió algo).
  await waitFor(() => expect(products.callsTo("list")).toHaveLength(2));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const row = within(screen.getByRole("table")).getByRole("row", { name: /Plan Boxeo/ });
  expect(within(row).getByText(/180\.000/)).toBeInTheDocument();
  expect(within(row).getByText("30 días")).toBeInTheDocument();
});

it("desactivar avisa que deja de venderse; «Volver» no guarda", async () => {
  const { user, products } = setup();
  const dialog = await openEditor(user, "Pack completo");

  await user.click(within(dialog).getByRole("checkbox", { name: /Activo/ }));
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));
  const confirm = screen.getByRole("alertdialog");
  expect(
    within(confirm).getByText("Se desactiva: deja de venderse en la tienda."),
  ).toBeInTheDocument();
  await user.click(within(confirm).getByRole("button", { name: "Volver" }));

  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(within(dialog).getByRole("checkbox", { name: /Activo/ })).not.toBeChecked();
  expect(products.callsTo("update")).toEqual([]);
});

it("sin cambios no se puede revisar; con errores los marca en el campo sin confirmar", async () => {
  const { user } = setup();
  const dialog = await openEditor(user, "Plan Boxeo");
  const review = within(dialog).getByRole("button", { name: "Revisar cambios" });
  expect(review).toBeDisabled();

  const price = within(dialog).getByLabelText("Precio (COP)");
  await user.clear(price);
  await user.type(price, "1.000");
  // Antes de revisar, el rango va como ayuda y no dice «Se cobra».
  expect(within(dialog).queryByText(/Se cobra/)).not.toBeInTheDocument();
  await user.click(review);

  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(price).toHaveAttribute("aria-invalid", "true");
  expect(price).toHaveFocus();
  expect(within(dialog).getByText(PRICE_RANGE_MESSAGE)).toBeInTheDocument();
});

it("un tope de la API vuelve al campo que lo causó", async () => {
  const products = new FakeProductsRepository({
    errors: {
      update: [new AppError("INVALID_PRODUCT", 422, undefined, { field: "access_days" })],
    },
  });
  const { user } = setup(products);
  const dialog = await openEditor(user, "Plan Boxeo");

  const days = within(dialog).getByLabelText("Duración del acceso (días)");
  await user.clear(days);
  await user.type(days, "90");
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(days).toHaveAttribute("aria-invalid", "true");
  await waitFor(() => expect(days).toHaveFocus());

  // Sin editar, «Revisar cambios» no vuelve a ofrecer el mismo valor rechazado.
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(products.callsTo("update")).toHaveLength(1);
});

it("otro error se muestra en la confirmación y se puede reintentar", async () => {
  const products = new FakeProductsRepository({
    errors: { update: [new AppError("FORBIDDEN", 403)] },
  });
  const { user } = setup(products);
  const dialog = await openEditor(user, "Acceso directo");

  await user.click(within(dialog).getByRole("checkbox", { name: /Activo/ }));
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  const confirm = screen.getByRole("alertdialog");
  expect(await within(confirm).findByRole("alert")).toBeInTheDocument();
  await user.click(within(confirm).getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Acceso directo actualizado")).toBeInTheDocument();
  expect(products.callsTo("update")).toHaveLength(2);
});

it("si la lista falla, ofrece reintentar", async () => {
  const products = new FakeProductsRepository({
    errors: { list: [new AppError("FORBIDDEN", 403)] },
  });
  const { user } = setup(products);

  await user.click(await screen.findByRole("button", { name: /Reintentar/ }));

  expect(await screen.findByRole("table")).toBeInTheDocument();
});
