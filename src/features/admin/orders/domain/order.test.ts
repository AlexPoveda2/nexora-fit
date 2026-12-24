import {
  buyerText,
  entitlementText,
  orderDate,
  orderPrice,
  paymentMethodText,
  productText,
  wompiEventOrigin,
  wompiStatusText,
  type OrderSummary,
  type WompiEvent,
} from "./order";

const order: OrderSummary = {
  id: "o-1",
  reference: "NXF-ABC123",
  status: "pending",
  product: { id: "p-1", slug: "plan-boxeo", name: "Plan Boxeo", type: "plan" },
  name: "Laura Gómez",
  email: "laura@correo.com",
  whatsapp: null,
  amountCop: 160000,
  creditCop: 0,
  level: null,
  levelDiscountCop: 0,
  amountMismatch: false,
  paymentLink: false,
  createdAt: "2026-12-08T14:55:00Z",
  approvedAt: null,
};

const event: WompiEvent = {
  id: "e-1",
  receivedAt: "2026-12-08T15:00:00Z",
  checksumOk: true,
  processed: true,
  event: "transaction.updated",
  source: null,
  transactionId: "t-1",
  status: "APPROVED",
  amountCop: 160000,
  paymentMethodType: "CARD",
  payload: {},
};

it("la fecha de la orden es la de pago o, si no se pagó, la de creación", () => {
  expect(orderDate(order)).toBe("2026-12-08T14:55:00Z");
  expect(orderDate({ ...order, approvedAt: "2026-12-08T15:00:00Z" })).toBe("2026-12-08T15:00:00Z");
});

it("muestra el nombre o el correo, y «Producto borrado» sin producto", () => {
  expect(buyerText(order)).toBe("Laura Gómez");
  expect(buyerText({ ...order, name: null })).toBe("laura@correo.com");
  expect(productText(order)).toBe("Plan Boxeo");
  expect(productText({ ...order, product: null })).toBe("Producto borrado");
});

it("el producto lleva el nivel comprado (NIV-1); sin nivel, solo el producto", () => {
  expect(productText({ ...order, level: "intermediate" })).toBe("Plan Boxeo · Intermedio");
  expect(productText({ ...order, level: "basic" })).toBe("Plan Boxeo · Básico");
});

it("el precio suma lo cobrado, el descuento por subir de nivel y el crédito", () => {
  expect(orderPrice({ amountCop: 164000, levelDiscountCop: 56000, creditCop: 60000 })).toBe(280000);
  expect(orderPrice(order)).toBe(160000);
});

it("nombra el acceso por su plan o como acceso directo", () => {
  const base = { id: "x", startsAt: "", endsAt: "", revoked: false };
  expect(entitlementText({ ...base, type: "plan", planName: "Boxeo" })).toBe("Boxeo");
  expect(entitlementText({ ...base, type: "direct_access", planName: null })).toBe(
    "Acceso directo",
  );
});

it("dice de dónde salió cada evento de Wompi", () => {
  expect(wompiEventOrigin(event)).toBe("Webhook · transaction.updated");
  expect(wompiEventOrigin({ ...event, event: null, source: "admin_reconcile" })).toBe(
    "Consulta desde el panel",
  );
  expect(wompiEventOrigin({ ...event, event: null, source: "otra_cosa" })).toBe(
    "Consulta (otra_cosa)",
  );
});

it("traduce el estado y el medio de pago de Wompi, y deja tal cual lo desconocido", () => {
  expect(wompiStatusText("DECLINED")).toBe("Rechazada");
  expect(wompiStatusText("RARO")).toBe("RARO");
  expect(paymentMethodText("NEQUI")).toBe("Nequi");
  expect(paymentMethodText("OTRO")).toBe("OTRO");
});
