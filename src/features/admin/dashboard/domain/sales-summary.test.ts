import { activeCountText, payerText, salesCountText, type RecentPayment } from "./sales-summary";

const payment: RecentPayment = {
  orderId: "o-1",
  reference: "NXF-ABC123",
  productName: "Plan Boxeo",
  name: "Laura Gómez",
  email: "laura@correo.com",
  amountCop: 160000,
  paidAt: "2026-12-08T14:30:00Z",
};

describe("salesCountText", () => {
  it("dice «Sin ventas» en vez de un cero", () => {
    expect(salesCountText(0)).toBe("Sin ventas");
  });

  it("usa el singular con una venta y el plural con más", () => {
    expect(salesCountText(1)).toBe("1 venta");
    expect(salesCountText(12)).toBe("12 ventas");
  });
});

describe("activeCountText", () => {
  it("concuerda en número", () => {
    expect(activeCountText(1)).toBe("1 vigente");
    expect(activeCountText(0)).toBe("0 vigentes");
    expect(activeCountText(5)).toBe("5 vigentes");
  });
});

describe("payerText", () => {
  it("muestra el nombre y, en una orden vieja sin nombre, el correo", () => {
    expect(payerText(payment)).toBe("Laura Gómez");
    expect(payerText({ ...payment, name: null })).toBe("laura@correo.com");
  });
});
