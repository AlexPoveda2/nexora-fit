import {
  InvalidRoutineTextError,
  routineTextIssue,
  type RoutinePreview,
} from "../../domain/routine-import";
import type { PlansEditorRepository } from "../ports";

/**
 * Vista previa de una rutina pegada (endpoints §10.3): revisa el texto con las reglas de la API
 * (no vacío, hasta 200 000 caracteres) y lo manda a leer. No guarda nada: el editor carga el día
 * que se elija y se guarda con «Guardar día».
 */
export async function previewRoutine(
  repo: PlansEditorRepository,
  text: string,
): Promise<RoutinePreview> {
  const issue = routineTextIssue(text);
  if (issue) throw new InvalidRoutineTextError(issue);
  return repo.parseRoutine(text);
}
