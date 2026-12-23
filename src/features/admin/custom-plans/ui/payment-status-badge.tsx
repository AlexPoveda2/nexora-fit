import { Badge } from "@/shared/ui/badge";

import { PAYMENT_STATUS_TONE, paymentStatusLabel, type PaymentStatus } from "../domain/custom-plan";

/**
 * Estado del pago del plan; sin orden (o con un estado que el front no conoce), «Sin pago». Con
 * `renewal`, el de su link de renovación (`PER-9`).
 */
export function PaymentStatusBadge({
  status,
  renewal = false,
}: {
  status: PaymentStatus | null;
  renewal?: boolean;
}) {
  if (!status) return <Badge variant="neutral">Sin pago</Badge>;
  return <Badge variant={PAYMENT_STATUS_TONE[status]}>{paymentStatusLabel(status, renewal)}</Badge>;
}
