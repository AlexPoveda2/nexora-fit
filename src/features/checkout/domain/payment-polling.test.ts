import type { CurrentOrder } from "./order";
import {
  PAYMENT_POLL_INTERVAL_MS,
  PAYMENT_POLL_TIMEOUT_MS,
  shouldKeepPolling,
} from "./payment-polling";

const order = (status: CurrentOrder["status"]): CurrentOrder => ({
  reference: "NXF-8F3K2M",
  status,
  product: { slug: "plan-boxeo", name: "Plan Boxeo" },
  level: "basic",
  accessDays: 365,
  result: null,
  payment: null,
});

it("sigue consultando mientras la orden está pendiente y no llegó el tope", () => {
  expect(shouldKeepPolling(order("pending"), 0)).toBe(true);
  const lastBeforeCap = PAYMENT_POLL_TIMEOUT_MS - PAYMENT_POLL_INTERVAL_MS - 1;
  expect(shouldKeepPolling(order("pending"), lastBeforeCap)).toBe(true);
});

it("deja de consultar a los 5 minutos aunque siga pendiente: ninguna consulta cae en el tope", () => {
  expect(PAYMENT_POLL_INTERVAL_MS).toBe(3_000);
  expect(PAYMENT_POLL_TIMEOUT_MS).toBe(300_000);
  const nextWouldHitCap = PAYMENT_POLL_TIMEOUT_MS - PAYMENT_POLL_INTERVAL_MS;
  expect(shouldKeepPolling(order("pending"), nextWouldHitCap)).toBe(false);
  expect(shouldKeepPolling(order("pending"), PAYMENT_POLL_TIMEOUT_MS)).toBe(false);
});

it("deja de consultar cuando la orden llega a un estado final", () => {
  for (const status of ["approved", "declined", "expired", "voided", "refunded"] as const) {
    expect(shouldKeepPolling(order(status), 0)).toBe(false);
  }
});

it("no consulta si este navegador no tiene orden o la consulta falló", () => {
  expect(shouldKeepPolling(null, 0)).toBe(false);
  expect(shouldKeepPolling(undefined, 0)).toBe(false);
});
