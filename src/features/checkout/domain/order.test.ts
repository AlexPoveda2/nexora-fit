import { isOrderStatus, isTerminal } from "./order";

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
