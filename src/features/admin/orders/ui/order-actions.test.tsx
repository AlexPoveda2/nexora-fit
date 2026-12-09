import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeOrdersRepository, sampleOrder } from "@/test/fakes/fake-orders-repository";
import { renderWithContainer } from "@/test/render";

import { OrderDetailView } from "./order-detail-view";

const approved = sampleOrder();
const pending = sampleOrder({
  id: "o-pend",
  reference: "NXF-PEND01",
  status: "pending",
  approvedAt: null,
  entitlements: [],
  wompiEvents: [],
  wompiEventsTotal: 0,
});

function setup(orders: FakeOrdersRepository, id: string) {
  const user = userEvent.setup();
  renderWithContainer(<OrderDetailView id={id} />, { orders });
  return { user, orders };
}

const actions = async () => within(await screen.findByRole("region", { name: "Acciones" }));

describe("anular o reembolsar", () => {
  it("pide confirmación con la referencia, el tipo y el motivo, y cuenta lo que cambió", async () => {
    const orders = new FakeOrdersRepository({
      orders: [approved],
      voidExtras: { returnedCreditCop: 80000 },
    });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByRole("heading")).toHaveTextContent("¿Reembolsar la orden NXF-ABAHT4?");
    await user.click(dialog.getByRole("radio", { name: "Anular" }));
    expect(dialog.getByRole("heading")).toHaveTextContent("¿Anular la orden NXF-ABAHT4?");
    await user.type(dialog.getByLabelText("Motivo"), "Compra de prueba");
    await user.click(dialog.getByRole("button", { name: "Anular orden" }));

    expect(await screen.findByText(/La orden quedó anulada/)).toBeInTheDocument();
    expect(screen.getByText("Se revocó 1 acceso.")).toBeInTheDocument();
    expect(screen.getByText(/Se devolvieron \$\s80\.000 de crédito/)).toBeInTheDocument();
    expect(orders.voidCalls).toEqual([
      { id: approved.id, status: "voided", reason: "Compra de prueba" },
    ]);
    // La orden ya no es aprobada: sin botón para anularla otra vez, y el motivo se ve arriba.
    expect(screen.queryByRole("button", { name: "Anular o reembolsar" })).not.toBeInTheDocument();
    expect(screen.getByText("Motivo: Compra de prueba")).toBeInTheDocument();
    expect(screen.getAllByText("Anulada")[0]).toBeInTheDocument();
  });

  it("no envía sin motivo y lo dice junto al campo", async () => {
    const orders = new FakeOrdersRepository({ orders: [approved] });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText("Motivo"), "   ");
    await user.click(dialog.getByRole("button", { name: "Reembolsar orden" }));

    expect(dialog.getByText("Escribe el motivo: queda guardado en la orden.")).toBeInTheDocument();
    expect(dialog.getByLabelText("Motivo")).toHaveAttribute("aria-invalid", "true");
    expect(orders.voidCalls).toEqual([]);
  });

  it("avisa si otra orden ya usó el crédito que se canceló, con enlace a ella", async () => {
    const orders = new FakeOrdersRepository({
      orders: [approved],
      voidExtras: {
        cancelledCredits: [
          {
            id: "c-1",
            kind: "direct_access",
            amountCop: 80000,
            state: "reserved",
            usedBy: { id: "o-link", reference: "NXF-LINK01" },
          },
        ],
      },
    });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText("Motivo"), "Pidió reembolso");
    await user.click(dialog.getByRole("button", { name: "Reembolsar orden" }));

    expect(await screen.findByText(/La orden quedó reembolsada/)).toBeInTheDocument();
    expect(screen.getByText(/ya estaba descontado en la orden pendiente/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "NXF-LINK01" })).toHaveAttribute(
      "href",
      "/admin/ordenes/o-link",
    );
  });

  it("si otra persona ya la cambió (409) cierra el diálogo, lo dice y muestra la orden real", async () => {
    const orders = new FakeOrdersRepository({
      orders: [approved],
      errors: { void: [new AppError("INVALID_ORDER_STATE", 409, undefined, { reason: "status" })] },
    });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText("Motivo"), "Pidió reembolso");
    orders.changeElsewhere(approved.id, { status: "refunded" });
    await user.click(dialog.getByRole("button", { name: "Reembolsar orden" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("La orden ya cambió de estado mientras tanto");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(alert.parentElement).toHaveFocus();
    expect(await screen.findAllByText("Reembolsada")).not.toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Anular o reembolsar" })).not.toBeInTheDocument();
  });

  it("si la API no acepta el motivo, marca el campo", async () => {
    const orders = new FakeOrdersRepository({
      orders: [approved],
      errors: { void: [new AppError("VALIDATION_ERROR", 422)] },
    });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText("Motivo"), "Pidió reembolso");
    await user.click(dialog.getByRole("button", { name: "Reembolsar orden" }));

    expect(await dialog.findByText("Revisa el motivo: de 1 a 500 caracteres.")).toBeInTheDocument();
    expect(dialog.getByLabelText("Motivo")).toHaveAttribute("aria-invalid", "true");
    expect(dialog.getByLabelText("Motivo")).toHaveFocus();
    expect(dialog.queryByText("Revisa los campos marcados.")).not.toBeInTheDocument();
  });

  it("al terminar, el foco pasa al resultado (el botón ya no existe)", async () => {
    const orders = new FakeOrdersRepository({ orders: [approved] });
    const { user } = setup(orders, approved.id);

    await user.click((await actions()).getByRole("button", { name: "Anular o reembolsar" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.type(dialog.getByLabelText("Motivo"), "Pidió reembolso");
    await user.click(dialog.getByRole("button", { name: "Reembolsar orden" }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("La orden quedó reembolsada.");
    await waitFor(() => expect(status.parentElement).toHaveFocus());
  });

  it("Cancelar cierra sin enviar y devuelve el foco al botón", async () => {
    const orders = new FakeOrdersRepository({ orders: [approved] });
    const { user } = setup(orders, approved.id);

    const trigger = (await actions()).getByRole("button", { name: "Anular o reembolsar" });
    await user.click(trigger);
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancelar" }),
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(orders.voidCalls).toEqual([]);
  });
});

describe("consultar Wompi", () => {
  it("solo sale en órdenes del Widget sin resolver", async () => {
    setup(new FakeOrdersRepository({ orders: [approved] }), approved.id);

    expect(
      (await actions()).queryByRole("button", { name: "Consultar Wompi" }),
    ).not.toBeInTheDocument();
  });

  it("un link de pago vencido se revisa en el panel de Wompi", async () => {
    const link = { ...pending, status: "expired" as const, paymentLink: true };
    setup(new FakeOrdersRepository({ orders: [link] }), link.id);

    expect(
      (await actions()).getByText(/Esta orden es de un link de pago: su pago se revisa/),
    ).toBeInTheDocument();
  });

  it("pide confirmación y muestra que la orden se aprobó", async () => {
    const orders = new FakeOrdersRepository({
      orders: [pending],
      reconcileWith: {
        status: "approved",
        wompi: { transactionId: "t-1", status: "APPROVED", amountCop: 160000 },
        changed: true,
        needsReview: false,
      },
    });
    const { user } = setup(orders, pending.id);

    await user.click((await actions()).getByRole("button", { name: "Consultar Wompi" }));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByRole("heading")).toHaveTextContent(
      "¿Consultar a Wompi la orden NXF-PEND01?",
    );
    await user.click(dialog.getByRole("button", { name: "Consultar Wompi" }));

    expect(
      await screen.findByText("La orden se actualizó con lo que dice Wompi: «Aprobada»."),
    ).toBeInTheDocument();
    expect(orders.reconcileCalls).toEqual([pending.id]);
    expect(screen.getAllByText("Aprobada")[0]).toBeInTheDocument();
  });

  it("alerta para soporte cuando Wompi cobró pero la orden no se aprobó (needs_review)", async () => {
    const expired = { ...pending, status: "expired" as const };
    const orders = new FakeOrdersRepository({
      orders: [expired],
      reconcileWith: {
        wompi: { transactionId: "t-1", status: "APPROVED", amountCop: 160000 },
        changed: false,
        needsReview: true,
      },
    });
    const { user } = setup(orders, expired.id);

    await user.click((await actions()).getByRole("button", { name: "Consultar Wompi" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Consultar Wompi" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Wompi dice «Aprobada», pero la orden no se aprobó");
    expect(alert).toHaveTextContent("da el acceso a mano desde Alumnos");
  });

  it("si Wompi no responde (503) lo dice y deja consultar de nuevo", async () => {
    const orders = new FakeOrdersRepository({
      orders: [pending],
      errors: { reconcile: [new AppError("PAYMENT_PROVIDER_UNAVAILABLE", 503)] },
    });
    const { user } = setup(orders, pending.id);

    await user.click((await actions()).getByRole("button", { name: "Consultar Wompi" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Consultar Wompi" }));

    expect(await dialog.findByText(/Wompi no está disponible/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Consultar de nuevo" }));

    expect(await screen.findByText(/el alumno no llegó a pagar/)).toBeInTheDocument();
    expect(orders.reconcileCalls).toHaveLength(2);
  });

  it("un link de pago que llega a la API responde 409 payment_link y se explica", async () => {
    const orders = new FakeOrdersRepository({
      orders: [pending],
      errors: {
        reconcile: [
          new AppError("INVALID_ORDER_STATE", 409, undefined, { reason: "payment_link" }),
        ],
      },
    });
    const { user } = setup(orders, pending.id);

    await user.click((await actions()).getByRole("button", { name: "Consultar Wompi" }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Consultar Wompi" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta orden es de un link de pago: su pago se revisa en el panel de Wompi.",
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
