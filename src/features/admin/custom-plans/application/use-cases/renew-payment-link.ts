import type { CustomPlan } from "../../domain/custom-plan";
import type { CustomPlansRepository } from "../ports";

/**
 * Otro link de pago para un plan cuyo link venció sin pago (endpoints §10.2). La API decide si se
 * puede: si no, responde 409 `PAYMENT_LINK_NOT_RENEWABLE` con el motivo.
 */
export function renewPaymentLink(repo: CustomPlansRepository, planId: string): Promise<CustomPlan> {
  return repo.renewLink(planId);
}
