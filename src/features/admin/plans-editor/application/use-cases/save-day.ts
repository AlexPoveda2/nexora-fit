import {
  InvalidDayError,
  hasIssues,
  toContent,
  validateDraft,
  type DayDraft,
} from "../../domain/day-draft";
import type { PlanTree } from "../../domain/plan-tree";
import type { PlansEditorRepository } from "../ports";

/**
 * Guardar el día con un solo `PUT` (endpoints §10.3). Antes de llamar a la API se valida con sus
 * mismas reglas: si algo falla, `InvalidDayError` con lo que hay que corregir y no se manda nada.
 * La API además puede responder `UNKNOWN_VIDEO_IDS` (videos que no existen en la biblioteca).
 */
export async function saveDay(
  repo: PlansEditorRepository,
  dayId: string,
  draft: DayDraft,
): Promise<PlanTree> {
  const issues = validateDraft(draft);
  if (hasIssues(issues)) throw new InvalidDayError(issues);
  return repo.saveDayContent(dayId, toContent(draft));
}
