import { AppError } from "@/shared/domain/errors";

import type { OrderDetail, OrderSummary } from "./order";

// Anular y conciliar órdenes (contrato §10.5). Anular no mueve dinero: el reembolso se hace en el
// panel de Wompi. Lo que cambia (accesos, renovaciones, créditos) lo decide la API y aquí solo se
// cuenta en frases.

export type VoidKind = "voided" | "refunded";

export const VOID_KIND_LABEL: Record<VoidKind, string> = {
  voided: "Anular",
  refunded: "Reembolsar",
};

export const VOID_REASON_MAX = 500;

/** Solo una orden aprobada se anula o se reembolsa. */
export const canVoid = (order: OrderSummary) => order.status === "approved";

/**
 * «Consultar Wompi» solo en órdenes del Widget sin resolver: las de un link de pago traen una
 * referencia de Wompi que no se puede buscar por la nuestra (se revisan en su panel).
 */
export const canReconcile = (order: OrderSummary) =>
  !order.paymentLink &&
  (order.status === "pending" || order.status === "declined" || order.status === "expired");

/** Un link de pago sin resolver: no se concilia desde aquí. */
export const isUnresolvedPaymentLink = (order: OrderSummary) =>
  order.paymentLink &&
  (order.status === "pending" || order.status === "declined" || order.status === "expired");

export type CancelledCredit = {
  id: string;
  kind: string;
  amountCop: number;
  /** Cómo estaba al anular: `available`, `reserved`, `consumed` o `expired`. */
  state: string;
  /** La orden que ya lo descontó (pendiente si `reserved`, pagada si `consumed`). */
  usedBy: { id: string; reference: string } | null;
};

export type VoidResult = {
  order: OrderDetail;
  revokedEntitlements: number;
  movedEntitlements: number;
  returnedCreditCop: number;
  cancelledCredits: CancelledCredit[];
};

export type ReconcileResult = {
  order: OrderDetail;
  /** `null` si Wompi no tiene ninguna transacción con esa referencia. */
  wompi: { transactionId: string | null; status: string; amountCop: number } | null;
  changed: boolean;
  /** Wompi cobró pero la orden no quedó aprobada: lo revisa soporte. */
  needsReview: boolean;
};

export class InvalidVoidReasonError extends AppError {
  constructor() {
    super("INVALID_VOID_REASON", 422);
    this.name = "InvalidVoidReasonError";
  }
}

/** El motivo sin espacios de más; vacío o de más de 500 caracteres no vale. */
export function normalizeVoidReason(raw: string): string {
  const reason = raw.trim();
  if (reason === "" || reason.length > VOID_REASON_MAX) throw new InvalidVoidReasonError();
  return reason;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * Lo que hizo la anulación, en frases («Se revocaron 2 accesos»). `formatCop` lo pasa quien llama
 * (el dominio no formatea dinero).
 */
export function voidSummary(result: VoidResult, formatCop: (cop: number) => string): string[] {
  const lines: string[] = [];
  const revoked = result.revokedEntitlements;
  lines.push(
    revoked === 0
      ? "No había accesos que revocar."
      : plural(revoked, "Se revocó 1 acceso.", `Se revocaron ${revoked} accesos.`),
  );
  const moved = result.movedEntitlements;
  if (moved > 0) {
    lines.push(
      plural(
        moved,
        "Se adelantó 1 renovación que estaba en cola: empieza hoy.",
        `Se adelantaron ${moved} renovaciones que estaban en cola: empiezan hoy.`,
      ),
    );
  }
  if (result.returnedCreditCop > 0) {
    lines.push(
      `Se devolvieron ${formatCop(result.returnedCreditCop)} de crédito al alumno, hasta su vencimiento original.`,
    );
  }
  const cancelled = result.cancelledCredits.length;
  if (cancelled > 0) {
    lines.push(
      plural(
        cancelled,
        "Se canceló el crédito que había generado esta orden.",
        `Se cancelaron los ${cancelled} créditos que había generado esta orden.`,
      ),
    );
  }
  return lines;
}

/** Créditos cancelados que otra orden ya usó: soporte tiene que decidir qué hacer con ella. */
export const creditsAlreadyUsed = (result: VoidResult) =>
  result.cancelledCredits.filter(
    (credit) =>
      credit.usedBy !== null && (credit.state === "reserved" || credit.state === "consumed"),
  );

/** Qué dijo Wompi al conciliar, en una frase. `statusText` traduce el estado de Wompi. */
export function reconcileMessage(
  result: ReconcileResult,
  statusText: (status: string) => string,
): string {
  if (result.wompi === null) {
    return "Wompi no tiene ningún pago con esta referencia: el alumno no llegó a pagar.";
  }
  const status = statusText(result.wompi.status);
  if (result.needsReview) {
    return `Wompi dice «${status}», pero la orden no se aprobó: venció antes de que llegara el pago o se cobró otro monto. Revísala en el panel de Wompi; si corresponde, da el acceso a mano desde Alumnos.`;
  }
  return result.changed
    ? `La orden se actualizó con lo que dice Wompi: «${status}».`
    : `Wompi dice «${status}»: la orden no cambió.`;
}
