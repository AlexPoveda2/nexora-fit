import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { formatDate } from "@/shared/lib/format-date";
import { FakeOrdersRepository, sampleOrder } from "@/test/fakes/fake-orders-repository";
import { renderWithContainer } from "@/test/render";

import { OrderDetailView } from "./order-detail-view";

const order = sampleOrder();

function setup(orders = new FakeOrdersRepository({ orders: [order] }), id = order.id) {
  const user = userEvent.setup();
  renderWithContainer(<OrderDetailView id={id} />, { orders });
  return { user, orders };
}

it("muestra la referencia, el estado y los datos de la orden", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "NXF-ABAHT4" })).toBeInTheDocument();
  expect(screen.getAllByText("Aprobada")[0]).toBeInTheDocument();
  const facts = within(screen.getByRole("region", { name: "Datos de la orden" }));
  expect(facts.getByText("laura@correo.com")).toBeInTheDocument();
  expect(facts.getByText("WhatsApp +573001112233")).toBeInTheDocument();
  expect(facts.getByText("365 días")).toBeInTheDocument();
  expect(facts.getByText("Versión 2026-10")).toBeInTheDocument();
  expect(facts.getByRole("link", { name: /Laura Gómez · FRLAU2/ })).toHaveAttribute(
    "href",
    "/admin/alumnos/3ca7407f-9a1a-4e99-be2a-dcab4644f966",
  );
});

it("con nivel, lo muestra junto al producto y el descuento por subir de nivel (NIV-4)", async () => {
  const leveled = sampleOrder({
    level: "intermediate",
    amountCop: 224000,
    levelDiscountCop: 56000,
  });
  setup(new FakeOrdersRepository({ orders: [leveled] }), leveled.id);

  await screen.findByRole("heading", { level: 1, name: "NXF-ABAHT4" });
  const facts = within(screen.getByRole("region", { name: "Datos de la orden" }));
  expect(facts.getByText("Plan Boxeo · Intermedio")).toBeInTheDocument();
  const discount = facts.getByText("Descuento por subir de nivel").closest("div")!;
  expect(discount).toHaveTextContent(/\$\s56\.000/);
  expect(discount).toHaveTextContent(/precio \$\s280\.000/);
});

it("sin descuento por subir de nivel no muestra la línea", async () => {
  setup();

  await screen.findByRole("heading", { level: 1, name: "NXF-ABAHT4" });
  expect(screen.queryByText("Descuento por subir de nivel")).not.toBeInTheDocument();
});

it("lista los accesos que dio la orden y marca los revocados", async () => {
  setup(
    new FakeOrdersRepository({
      orders: [
        sampleOrder({
          entitlements: [
            ...order.entitlements,
            {
              id: "e-2",
              type: "direct_access",
              planName: null,
              startsAt: "2026-12-08T19:30:00Z",
              endsAt: "2027-01-07T19:30:00Z",
              revoked: true,
            },
          ],
        }),
      ],
    }),
  );

  const accesses = within(await screen.findByRole("region", { name: "Accesos que dio" }));
  expect(accesses.getByText("Boxeo")).toBeInTheDocument();
  const direct = accesses.getByText("Acceso directo").closest("li")!;
  expect(direct).toHaveTextContent("Revocado");
});

it("muestra el último día de cada acceso: ends_at es exclusivo (#179)", async () => {
  setup(
    new FakeOrdersRepository({
      orders: [
        sampleOrder({
          entitlements: [
            {
              id: "e-1",
              type: "plan",
              planName: "Boxeo",
              startsAt: "2026-12-08T19:30:00Z",
              // Medianoche del 1 de enero en Colombia: el último día es el 31 de diciembre.
              endsAt: "2027-01-01T05:00:00Z",
              revoked: false,
            },
          ],
        }),
      ],
    }),
  );

  const accesses = within(await screen.findByRole("region", { name: "Accesos que dio" }));
  const boxeo = accesses.getByText("Boxeo").closest("li")!;
  expect(boxeo).toHaveTextContent(
    `${formatDate("2026-12-08T19:30:00Z")} – ${formatDate("2026-12-31T12:00:00-05:00")}`,
  );
  expect(boxeo).not.toHaveTextContent(formatDate("2027-01-01T12:00:00-05:00"));
});

it("muestra los eventos de Wompi y su contenido al desplegarlos", async () => {
  const { user } = setup();

  const events = within(await screen.findByRole("region", { name: "Eventos de Wompi" }));
  const trigger = events.getByRole("button", { name: /Webhook · transaction\.updated/ });
  expect(trigger).toHaveTextContent("Aplicado");
  expect(trigger).toHaveTextContent(/Aprobada · \$\s160\.000 · Tarjeta/);

  await user.click(trigger);

  expect(events.getByText(/1234-1796786223-55555/)).toBeInTheDocument();
  expect(events.getByText(/"event": "transaction.updated"/)).toBeInTheDocument();
});

it("marca una firma inválida y no la presenta como un pago", async () => {
  setup(
    new FakeOrdersRepository({
      orders: [
        sampleOrder({
          status: "pending",
          approvedAt: null,
          wompiEvents: [{ ...order.wompiEvents[0]!, checksumOk: false, processed: false }],
        }),
      ],
    }),
  );

  const trigger = await screen.findByRole("button", { name: /Webhook/ });
  expect(trigger).toHaveTextContent("Firma inválida");
  expect(trigger).toHaveTextContent("No aplicado");
  expect(trigger).toHaveTextContent(/Dice: Aprobada/);
});

it("avisa cuántos eventos no se muestran", async () => {
  setup(new FakeOrdersRepository({ orders: [sampleOrder({ wompiEventsTotal: 63 })] }));

  expect(await screen.findByText("Se muestran los últimos 1 de 63.")).toBeInTheDocument();
});

it("alerta si Wompi cobró otro monto", async () => {
  setup(new FakeOrdersRepository({ orders: [sampleOrder({ amountMismatch: true })] }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Wompi cobró un monto distinto");
});

it("una orden anulada muestra cuándo y por qué", async () => {
  setup(
    new FakeOrdersRepository({
      orders: [
        sampleOrder({
          status: "refunded",
          voidedAt: "2026-12-09T15:00:00Z",
          voidReason: "Pidió reembolso a los 2 días",
        }),
      ],
    }),
  );

  expect(await screen.findByText(/Reembolsada el/)).toBeInTheDocument();
  expect(screen.getByText("Motivo: Pidió reembolso a los 2 días")).toBeInTheDocument();
});

it("una orden que no existe lo dice y lleva a la lista", async () => {
  setup(new FakeOrdersRepository(), "no-existe");

  expect(await screen.findByText("Esta orden no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver las órdenes" })).toHaveAttribute(
    "href",
    "/admin/ordenes",
  );
});

it("si la API falla deja reintentar", async () => {
  const { user } = setup(
    new FakeOrdersRepository({
      orders: [order],
      errors: { get: [new AppError("RATE_LIMITED", 429)] },
    }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("heading", { level: 1, name: "NXF-ABAHT4" })).toBeInTheDocument();
});
