import type { ExerciseIssues, IssueTarget } from "../domain/day-draft";

// Ids de los campos del editor del día: el foco y el desplazamiento van al primer problema
// (UX.md, editor de rutinas).
export const fieldId = {
  dayTitle: "dia-titulo",
  duration: "dia-duracion",
  blocks: "dia-bloques",
  blockTitle: (key: string) => `bloque-${key}-titulo`,
  exercise: (key: string, field: keyof ExerciseIssues) => `ejercicio-${key}-${field}`,
};

export function issueFieldId(target: IssueTarget): string {
  if (target.kind === "day") {
    if (target.field === "title") return fieldId.dayTitle;
    if (target.field === "durationMin") return fieldId.duration;
    return fieldId.blocks;
  }
  if (target.kind === "block") return fieldId.blockTitle(target.key);
  return fieldId.exercise(target.key, target.field);
}
