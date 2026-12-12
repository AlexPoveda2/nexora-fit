import type { CustomPlan } from "../../domain/custom-plan";
import type { CustomPlansRepository } from "../ports";

/**
 * Sam habilita el plan que el alumno ya pagó, cuando la rutina está lista (politicas.md `PER-3`,
 * `PER-4`): el mes empieza ahora y al alumno le llega un correo. La API decide si hay un pago
 * esperando: si no, 409 `NOTHING_TO_AUTHORIZE`.
 */
export function authorizeCustomPlan(
  repo: CustomPlansRepository,
  planId: string,
): Promise<CustomPlan> {
  return repo.authorize(planId);
}
