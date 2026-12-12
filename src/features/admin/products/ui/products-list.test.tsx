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
  expect(within(row).getByText("1 año")).toBeInTheDocument();
  expect(within(row).getByText("Inactivo")).toBeInTheDocument();
  const direct = within(table).getByRole("row", { name: /Acceso directo/ });
  expect(within(direct).getByText("30 días")).toBeInTheDocument();
});

it("sin duraciones (acceso directo), cambia el precio y los días tras confirmar", async () => {
  const { user, products } = setup();
  const dialog = await openEditor(user, "Acceso directo");

  const price = within(dialog).getByLabelText("Precio (COP)");
  await user.clear(price);
  await user.type(price, "180.000");
  expect(within(dialog).getByText(/Se cobra \$\s180\.000\./)).toBeInTheDocument();
  const days = within(dialog).getByLabelText("Duración del acceso (días)");
  await user.clear(days);
  await user.type(days, "45");
  await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));

  const confirm = screen.getByRole("alertdialog", { name: "¿Cambiar Acceso directo?" });
  expect(within(confirm).getByText(/Precio: \$\s80\.000 → \$\s180\.000/)).toBeInTheDocument();
  expect(within(confirm).getByText("Duración: 30 días → 45 días")).toBeInTheDocument();
  expect(products.callsTo("update")).toEqual([]);
  await user.click(within(confirm).getByRole("button", { name: "Guardar cambios" }));

  expect(await screen.findByText("Acceso directo actualizado")).toBeInTheDocument();
  expect(products.callsTo("update")).toEqual([
    ["p-directo", { priceCop: 180_000, accessDays: 45 }],
  ]);
  // Después de guardar vuelve a pedir la lista (por si otro admin cambió algo).
  await waitFor(() => expect(products.callsTo("list")).toHaveLength(2));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const row = within(screen.getByRole("table")).getByRole("row", { name: /Acceso directo/ });
  expect(within(row).getByText(/180\.000/)).toBeInTheDocument();
  expect(within(row).getByText("45 días")).toBeInTheDocument();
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
  const dialog = await openEditor(user, "Acceso directo");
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
  const dialog = await openEditor(user, "Acceso directo");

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

describe("duraciones de un plan o el pack (politicas.md DUR-1, DUR-6)", () => {
  it("pone a la venta una duración con su precio tras confirmar", async () => {
    const { user, products } = setup();
    const dialog = await openEditor(user, "Plan Boxeo");
    // Los días son fijos: no hay campo para cambiarlos.
    expect(within(dialog).queryByLabelText("Duración del acceso (días)")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("checkbox", { name: /1 mes/ }));
    const price = within(dialog).getByLabelText("Precio de 1 mes (COP)");
    await user.clear(price);
    await user.type(price, "25.000");
    await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));

    const confirm = screen.getByRole("alertdialog", { name: "¿Cambiar Plan Boxeo?" });
    expect(within(confirm).getByText(/1 mes: \$\s13\.333 → \$\s25\.000/)).toBeInTheDocument();
    expect(within(confirm).getByText("1 mes: se pone a la venta.")).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Plan Boxeo actualizado")).toBeInTheDocument();
    expect(products.callsTo("update")).toEqual([
      ["p-boxeo", { options: [{ months: 1, priceCop: 25_000, active: true }] }],
    ]);
    const row = within(screen.getByRole("table")).getByRole("row", { name: /Plan Boxeo/ });
    expect(within(row).getByText("1 mes · 1 año")).toBeInTheDocument();
  });

  it("no deja quitar de la venta todas las duraciones", async () => {
    const { user, products } = setup();
    const dialog = await openEditor(user, "Plan Boxeo");

    await user.click(within(dialog).getByRole("checkbox", { name: /1 año/ }));
    await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(within(dialog).getByText("Deja al menos una duración a la venta.")).toBeInTheDocument();
    expect(within(dialog).getByRole("checkbox", { name: /1 mes/ })).toHaveFocus();
    expect(products.callsTo("update")).toEqual([]);
  });

  it("un precio fuera de rango se marca en su duración", async () => {
    const { user } = setup();
    const dialog = await openEditor(user, "Pack completo");

    const price = within(dialog).getByLabelText("Precio de 3 meses (COP)");
    await user.clear(price);
    await user.type(price, "1.000");
    await user.click(within(dialog).getByRole("button", { name: "Revisar cambios" }));

    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(price).toHaveFocus();
    expect(within(dialog).getByText(PRICE_RANGE_MESSAGE)).toBeInTheDocument();
  });
});

it("si la lista falla, ofrece reintentar", async () => {
  const products = new FakeProductsRepository({
    errors: { list: [new AppError("FORBIDDEN", 403)] },
  });
  const { user } = setup(products);

  await user.click(await screen.findByRole("button", { name: /Reintentar/ }));

  expect(await screen.findByRole("table")).toBeInTheDocument();
});
