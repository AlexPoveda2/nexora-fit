import {
  sampleCreatedOrder,
  samplePendingOrderWithWidget,
} from "@/test/fakes/fake-checkout-repository";

import { canReopenOrder, isOrderStatus, isTerminal, reopenableOrder } from "./order";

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

describe("reopenableOrder", () => {
  const now = Date.parse(sampleCreatedOrder.payment.expirationTime) - 10 * 60_000;

  const wanted = {
    productSlug: "plan-boxeo",
    level: "basic" as const,
    accessDays: 365,
    email: "laura@correo.com",
    shownTotalCop: 160000,
  };

  it("la pendiente del mismo producto y correo (sin importar mayúsculas ni espacios)", () => {
    expect(
      reopenableOrder(
        samplePendingOrderWithWidget,
        { ...wanted, email: " Laura@Correo.com " },
        now,
      ),
    ).toEqual({ reference: "NXF-8F3K2M", payment: sampleCreatedOrder.payment });
  });

  it("puede cobrar menos que el total que se ve (crédito reservado), nunca más", () => {
    expect(
      reopenableOrder(samplePendingOrderWithWidget, { ...wanted, shownTotalCop: 240000 }, now),
    ).not.toBeNull();
    expect(
      reopenableOrder(samplePendingOrderWithWidget, { ...wanted, shownTotalCop: 159999 }, now),
    ).toBeNull();
  });

  it("ninguna si no hay orden, no está pendiente, no trae Widget o es de otro producto o correo", () => {
    expect(reopenableOrder(null, wanted, now)).toBeNull();
    expect(
      reopenableOrder({ ...samplePendingOrderWithWidget, status: "declined" }, wanted, now),
    ).toBeNull();
    expect(
      reopenableOrder({ ...samplePendingOrderWithWidget, payment: null }, wanted, now),
    ).toBeNull();
    expect(
      reopenableOrder(
        samplePendingOrderWithWidget,
        { ...wanted, productSlug: "pack-completo" },
        now,
      ),
    ).toBeNull();
    expect(
      reopenableOrder(samplePendingOrderWithWidget, { ...wanted, email: "otra@correo.com" }, now),
    ).toBeNull();
  });

  it("ninguna si es de otro nivel: la del Básico no paga el Intermedio (NIV-1)", () => {
    expect(
      reopenableOrder(samplePendingOrderWithWidget, { ...wanted, level: "intermediate" }, now),
    ).toBeNull();
    expect(
      reopenableOrder({ ...samplePendingOrderWithWidget, level: null }, wanted, now),
    ).toBeNull();
  });

  it("ninguna si es de otra duración, o no se sabe de cuál (#264 del back)", () => {
    // Una orden pendiente de 1 mes no paga los 12 meses que se eligieron, aunque cobre menos.
    expect(
      reopenableOrder({ ...samplePendingOrderWithWidget, accessDays: 30 }, wanted, now),
    ).toBeNull();
    expect(
      reopenableOrder({ ...samplePendingOrderWithWidget, accessDays: null }, wanted, now),
    ).toBeNull();
  });

  it("ninguna si el Widget vence en menos de un minuto", () => {
    const expires = Date.parse(sampleCreatedOrder.payment.expirationTime);
    expect(reopenableOrder(samplePendingOrderWithWidget, wanted, expires - 30_000)).toBeNull();
  });
});
