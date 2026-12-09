import { sampleCreatedOrder } from "@/test/fakes/fake-checkout-repository";

import { canReopenOrder, isOrderStatus, isTerminal } from "./order";

it("solo una orden pendiente sigue esperando el resultado del pago", () => {
  expect(isTerminal("pending")).toBe(false);
  for (const status of ["approved", "declined", "expired", "voided", "refunded"] as const) {
    expect(isTerminal(status)).toBe(true);
  }
});

it("reconoce solo los estados del contrato", () => {
  expect(isOrderStatus("approved")).toBe(true);
  expect(isOrderStatus("APPROVED")).toBe(false);
  expect(isOrderStatus("created")).toBe(false);
});

describe("canReopenOrder", () => {
  const order = { ...sampleCreatedOrder };
  const expiresAt = Date.parse(order.payment.expirationTime);

  it("sirve mientras falte más de un minuto para que venza", () => {
    expect(canReopenOrder(order, expiresAt - 5 * 60_000)).toBe(true);
    expect(canReopenOrder(order, expiresAt - 30_000)).toBe(false);
    expect(canReopenOrder(order, expiresAt + 1)).toBe(false);
  });

  it("con una fecha ilegible no reabre", () => {
    expect(
      canReopenOrder({ ...order, payment: { ...order.payment, expirationTime: "x" } }, 0),
    ).toBe(false);
  });
});
