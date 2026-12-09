import { Badge } from "@/shared/ui/badge";

import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatus } from "../domain/order";

/** Estado de la orden en palabras; uno que el front no conoce, «Estado desconocido». */
export function OrderStatusBadge({ status }: { status: OrderStatus | null }) {
  if (!status) return <Badge variant="neutral">Estado desconocido</Badge>;
  return <Badge variant={ORDER_STATUS_TONE[status]}>{ORDER_STATUS_LABEL[status]}</Badge>;
}
