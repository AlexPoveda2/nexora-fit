import {
  hasChanges,
  InvalidPlanFormError,
  levelChanges,
  levelIssues,
  publicChanges,
  publicIssues,
  type LevelDraft,
  type PlanPublicDraft,
  type PlanPublicField,
} from "../../domain/plan-public";
import type { Level, PlanTree } from "../../domain/plan-tree";
import type { PlansEditorRepository } from "../ports";

/**
 * Guarda los datos públicos del plan: valida con los topes de la API y manda solo lo que cambió.
 * Sin cambios no llama a la API y devuelve el plan como está.
 */
export async function savePlanPublic(
  repository: PlansEditorRepository,
  plan: PlanTree,
  draft: PlanPublicDraft,
): Promise<PlanTree> {
  const issues = publicIssues(draft, plan);
  if (Object.keys(issues).length > 0) throw new InvalidPlanFormError<PlanPublicField>(issues);
  const changes = publicChanges(draft, plan);
  if (!hasChanges(changes)) return plan;
  return repository.updatePlan(plan.id, changes);
}

/** Igual para el resumen público de un nivel. */
export async function saveLevelSummary(
  repository: PlansEditorRepository,
  plan: PlanTree,
  level: Level,
  draft: LevelDraft,
): Promise<PlanTree> {
  const issues = levelIssues(draft, level);
  if (Object.keys(issues).length > 0) throw new InvalidPlanFormError<keyof LevelDraft>(issues);
  const changes = levelChanges(draft, level);
  if (!hasChanges(changes)) return plan;
  return repository.updateLevel(level.id, changes);
}
