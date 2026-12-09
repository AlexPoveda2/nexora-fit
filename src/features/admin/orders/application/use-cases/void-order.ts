import type { OrdersRepository } from "../ports";
import { normalizeVoidReason, type VoidKind, type VoidResult } from "../../domain/order-actions";

/**
 * Anula o reembolsa una orden aprobada (contrato §10.5). Valida el motivo antes de llamar a la
 * API; la API revoca los accesos, adelanta las renovaciones en cola y devuelve o cancela créditos.
 */
export async function voidOrder(
  orders: OrdersRepository,
  input: { orderId: string; status: VoidKind; reason: string },
): Promise<VoidResult> {
  const reason = normalizeVoidReason(input.reason);
  return orders.void(input.orderId, { status: input.status, reason });
}
