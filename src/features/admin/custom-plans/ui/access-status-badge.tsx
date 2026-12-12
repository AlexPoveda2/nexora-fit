import { Badge } from "@/shared/ui/badge";

import { ACCESS_STATUS_LABEL, ACCESS_STATUS_TONE, type AccessStatus } from "../domain/custom-plan";

/** Estado del acceso (politicas.md `PER-3`); sin pago todavía, nada. */
export function AccessStatusBadge({ status }: { status: AccessStatus | null }) {
  if (!status) return null;
  return <Badge variant={ACCESS_STATUS_TONE[status]}>{ACCESS_STATUS_LABEL[status]}</Badge>;
}
