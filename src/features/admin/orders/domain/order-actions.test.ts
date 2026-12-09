import { sampleOrder } from "@/test/fakes/fake-orders-repository";

import {
  canReconcile,
  canVoid,
  creditsAlreadyUsed,
  InvalidVoidReasonError,
  isUnresolvedPaymentLink,
  normalizeVoidReason,
  reconcileMessage,
  voidSummary,
  type VoidResult,
} from "./order-actions";

const cop = (n: number) => `$${n}`;
const order = sampleOrder();

function result(overrides: Partial<VoidResult> = {}): VoidResult {
  return {
    order,
    revokedEntitlements: 1,
    movedEntitlements: 0,
    returnedCreditCop: 0,
    cancelledCredits: [],
    ...overrides,
  };
}

describe("qué acciones tiene una orden", () => {
  it("solo una aprobada se anula", () => {
    expect(canVoid(order)).toBe(true);
    expect(canVoid({ ...order, status: "pending" })).toBe(false);
    expect(canVoid({ ...order, status: "voided" })).toBe(false);
  });

  it("se consulta a Wompi una del Widget pendiente, rechazada o vencida", () => {
    expect(canReconcile({ ...order, status: "pending" })).toBe(true);
    expect(canReconcile({ ...order, status: "declined" })).toBe(true);
    expect(canReconcile({ ...order, status: "expired" })).toBe(true);
    expect(canReconcile(order)).toBe(false);
  });

  it("un link de pago sin resolver no se concilia desde el panel", () => {
    const link = { ...order, status: "expired" as const, paymentLink: true };
    expect(canReconcile(link)).toBe(false);
    expect(isUnresolvedPaymentLink(link)).toBe(true);
    expect(isUnresolvedPaymentLink({ ...link, status: "approved" })).toBe(false);
  });
});

describe("normalizeVoidReason", () => {
  it("quita los espacios de los extremos", () => {
    expect(normalizeVoidReason("  Pidió reembolso  ")).toBe("Pidió reembolso");
  });

  it("no acepta un motivo en blanco ni de más de 500 caracteres", () => {
    expect(() => normalizeVoidReason("   ")).toThrow(InvalidVoidReasonError);
    expect(() => normalizeVoidReason("x".repeat(501))).toThrow(InvalidVoidReasonError);
    expect(normalizeVoidReason("x".repeat(500))).toHaveLength(500);
  });
});

describe("voidSummary", () => {
  it("cuenta en frases lo que cambió", () => {
    expect(
      voidSummary(
        result({
          revokedEntitlements: 2,
          movedEntitlements: 1,
          returnedCreditCop: 80000,
          cancelledCredits: [
            { id: "c", kind: "direct_access", amountCop: 80000, state: "available", usedBy: null },
          ],
        }),
        cop,
      ),
    ).toEqual([
      "Se revocaron 2 accesos.",
      "Se adelantó 1 renovación que estaba en cola: empieza hoy.",
      "Se devolvieron $80000 de crédito al alumno, hasta su vencimiento original.",
      "Se canceló el crédito que había generado esta orden.",
    ]);
  });

  it("dice si no había accesos que revocar", () => {
    expect(voidSummary(result({ revokedEntitlements: 0 }), cop)).toEqual([
      "No había accesos que revocar.",
    ]);
  });
});

it("creditsAlreadyUsed: los cancelados que otra orden ya apartó o descontó", () => {
  const usedBy = { id: "o-2", reference: "NXF-OTRA22" };
  const used = result({
    cancelledCredits: [
      { id: "a", kind: "direct_access", amountCop: 1, state: "available", usedBy: null },
      { id: "r", kind: "direct_access", amountCop: 1, state: "reserved", usedBy },
      { id: "c", kind: "plan", amountCop: 1, state: "consumed", usedBy },
    ],
  });
  expect(creditsAlreadyUsed(used).map((c) => c.id)).toEqual(["r", "c"]);
});

describe("reconcileMessage", () => {
  const text = (s: string) => s.toLowerCase();
  const base = { order, changed: false, needsReview: false };

  it("sin transacción en Wompi: el alumno no llegó a pagar", () => {
    expect(reconcileMessage({ ...base, wompi: null }, text)).toMatch(/no llegó a pagar/);
  });

  it("distingue si la orden cambió o no", () => {
    const wompi = { transactionId: "t", status: "APPROVED", amountCop: 1 };
    expect(reconcileMessage({ ...base, wompi, changed: true }, text)).toBe(
      "La orden se actualizó con lo que dice Wompi: «approved».",
    );
    expect(reconcileMessage({ ...base, wompi: { ...wompi, status: "DECLINED" } }, text)).toBe(
      "Wompi dice «declined»: la orden no cambió.",
    );
  });

  it("si Wompi cobró y la orden no se aprobó, pide revisarla", () => {
    const wompi = { transactionId: "t", status: "APPROVED", amountCop: 1 };
    expect(reconcileMessage({ ...base, wompi, needsReview: true }, text)).toMatch(
      /la orden no se aprobó/,
    );
  });
});
