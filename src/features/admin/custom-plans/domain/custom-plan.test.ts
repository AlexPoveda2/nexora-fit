import { AppError } from "@/shared/domain/errors";

import {
  daysWaiting,
  waitingLabel,
  canRenewLink,
  canRenewPlan,
  paymentStatusLabel,
  editorPath,
  parsePriceCop,
  priceIssue,
  rejectedField,
  renewBlock,
  renewBlockMessage,
} from "./custom-plan";

describe("parsePriceCop", () => {
  it.each([
    ["400000", 400_000],
    ["400.000", 400_000],
    ["$ 400.000", 400_000],
    [" 1.500 ", 1_500],
    ["20.000.000", 20_000_000],
  ])("lee «%s» como %d pesos", (raw, value) => {
    expect(parsePriceCop(raw)).toBe(value);
  });

  it.each(["", "400.000,50", "40.00", "4000.000", "cuatrocientos", "-400000", "400k"])(
    "no acepta «%s»",
    (raw) => {
      expect(parsePriceCop(raw)).toBeNull();
    },
  );
});

describe("priceIssue", () => {
  it("pide el precio si falta", () => {
    expect(priceIssue("  ")).toBe("Escribe el precio del plan.");
  });

  it("explica el formato si no es un número de pesos", () => {
    expect(priceIssue("400.000,50")).toMatch(/sin centavos/);
  });

  it("aplica los topes de la API", () => {
    expect(priceIssue("1.499")).toMatch(/entre \$ 1.500 y \$ 20.000.000/);
    expect(priceIssue("20.000.001")).toMatch(/entre/);
    expect(priceIssue("1.500")).toBeUndefined();
    expect(priceIssue("20.000.000")).toBeUndefined();
  });
});

describe("rejectedField", () => {
  const invalid = (field: unknown) =>
    new AppError("INVALID_CUSTOM_PLAN", 422, undefined, { field });

  it("traduce el campo de la API al del formulario", () => {
    expect(rejectedField(invalid("key_id"))).toBe("keyId");
    expect(rejectedField(invalid("name"))).toBe("name");
    expect(rejectedField(invalid("price_cop"))).toBe("priceCop");
  });

  it("ignora campos que el formulario no tiene y otros errores", () => {
    expect(rejectedField(invalid("access_days"))).toBeNull();
    expect(rejectedField(invalid(3))).toBeNull();
    expect(rejectedField(new AppError("INVALID_CUSTOM_PLAN", 422))).toBeNull();
    expect(
      rejectedField(new AppError("VALIDATION_ERROR", 422, undefined, { field: "name" })),
    ).toBeNull();
    expect(rejectedField(new Error("x"))).toBeNull();
  });
});

it("editorPath lleva al editor de rutinas del plan", () => {
  expect(editorPath("9ac10434-a4c0")).toBe("/admin/planes/9ac10434-a4c0");
});

describe("renovar el link", () => {
  it("se ofrece sin link que pagar y sin pago aprobado", () => {
    expect(canRenewLink({ paymentStatus: "expired", paymentLinkUrl: null })).toBe(true);
    expect(canRenewLink({ paymentStatus: "voided", paymentLinkUrl: null })).toBe(true);
    expect(canRenewLink({ paymentStatus: "pending", paymentLinkUrl: "https://x" })).toBe(false);
    expect(canRenewLink({ paymentStatus: "approved", paymentLinkUrl: null })).toBe(false);
  });

  it("«Renovar el plan» solo pagado, sin link por pagar y con el acceso ya autorizado", () => {
    const paid = { paymentStatus: "approved", paymentLinkUrl: null } as const;
    expect(canRenewPlan({ ...paid, accessStatus: "active" })).toBe(true);
    expect(canRenewPlan({ ...paid, accessStatus: "expired" })).toBe(true);
    expect(canRenewPlan({ ...paid, accessStatus: "awaiting_authorization" })).toBe(false);
    expect(canRenewPlan({ ...paid, accessStatus: null })).toBe(false);
    expect(
      canRenewPlan({
        paymentStatus: "pending",
        paymentLinkUrl: "https://x",
        accessStatus: "active",
      }),
    ).toBe(false);
  });

  it("nombra el link de renovación sin hacer ver el plan como no pagado", () => {
    expect(paymentStatusLabel("pending", true)).toBe("Renovación por pagar");
    expect(paymentStatusLabel("expired", true)).toBe("Renovación vencida");
    expect(paymentStatusLabel("approved", true)).toBe("Pagado");
    expect(paymentStatusLabel("pending", false)).toBe("Pendiente de pago");
  });

  it("lee el motivo del 409 y la hora desde la que se puede", () => {
    const error = new AppError("PAYMENT_LINK_NOT_RENEWABLE", 409, undefined, {
      reason: "recently_expired",
      renewable_at: "2026-12-09T03:00:00Z",
    });
    expect(renewBlock(error)).toEqual({
      reason: "recently_expired",
      renewableAt: "2026-12-09T03:00:00Z",
    });
    expect(
      renewBlock(new AppError("PAYMENT_LINK_NOT_RENEWABLE", 409, undefined, { reason: "x" })),
    ).toBeNull();
    expect(
      renewBlock(new AppError("CONFLICT", 409, undefined, { reason: "awaiting_authorization" })),
    ).toBeNull();
  });

  it("explica cada motivo sin repetir el texto del servidor", () => {
    expect(renewBlockMessage({ reason: "active", renewableAt: null }, null)).toMatch(/todavía/);
    expect(
      renewBlockMessage({ reason: "recently_expired", renewableAt: "x" }, "9/12/2026, 10:00 p. m."),
    ).toBe("El link acaba de vencer: podrás generar otro desde el 9/12/2026, 10:00 p. m.");
    expect(renewBlockMessage({ reason: "recently_expired", renewableAt: null }, null)).toMatch(
      /menos de una hora/,
    );
    expect(
      renewBlockMessage({ reason: "awaiting_authorization", renewableAt: null }, null),
    ).toMatch(/autorízalo antes de renovarlo/);
    expect(renewBlockMessage({ reason: "review", renewableAt: null }, null)).toMatch(/soporte/);
  });
});

it("daysWaiting cuenta días de calendario en Colombia desde el pago", () => {
  const since = "2026-12-05T15:00:00Z";
  const at = (iso: string) => Date.parse(iso);
  expect(daysWaiting(since, at("2026-12-05T23:00:00Z"))).toBe(0);
  expect(daysWaiting(since, at("2026-12-06T15:00:00Z"))).toBe(1);
  expect(daysWaiting(since, at("2026-12-11T14:59:00Z"))).toBe(6);
  // Pagó a las 11 p. m. y son las 9 a. m. del día siguiente (hora de Colombia): ya es «hace 1 día».
  expect(daysWaiting("2026-12-12T04:00:00Z", at("2026-12-12T14:00:00Z"))).toBe(1);
  // A las 11:59 p. m. de Colombia (04:59 UTC del día siguiente) sigue siendo el mismo día.
  expect(daysWaiting(since, at("2026-12-06T04:59:00Z"))).toBe(0);
  expect(daysWaiting("no es fecha", at("2026-12-11T14:59:00Z"))).toBe(0);
});

it("waitingLabel", () => {
  expect(waitingLabel(0)).toBe("Pagó hoy");
  expect(waitingLabel(1)).toBe("Espera hace 1 día");
  expect(waitingLabel(6)).toBe("Espera hace 6 días");
});
