import type { CustomPlan, NewCustomPlan } from "../../domain/custom-plan";
import type { CustomPlansRepository } from "../ports";

/**
 * Crear un plan personalizado con su link de pago (planeación §9.4). El nombre va sin espacios de
 * más; el crédito del acceso directo lo descuenta la API y viene en la respuesta.
 */
export function createCustomPlan(
  repo: CustomPlansRepository,
  input: NewCustomPlan,
): Promise<CustomPlan> {
  return repo.create({ ...input, name: input.name.trim() });
}
