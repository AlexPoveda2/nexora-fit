import { Badge } from "@/shared/ui/badge";

import {
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_TONE,
  type PaymentStatus,
} from "../domain/custom-plan";

/** Estado del pago del plan; sin orden (o con un estado que el front no conoce), «Sin pago». */
export function PaymentStatusBadge({ status }: { status: PaymentStatus | null }) {
  if (!status) return <Badge variant="neutral">Sin pago</Badge>;
  return <Badge variant={PAYMENT_STATUS_TONE[status]}>{PAYMENT_STATUS_LABEL[status]}</Badge>;
}
