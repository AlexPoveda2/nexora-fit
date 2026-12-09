import {
  normalizeAnswers,
  type Questionnaire,
  type QuestionnaireAnswers,
} from "../../domain/questionnaire";
import type { StudentRepository } from "../ports";

/**
 * Enviar el cuestionario del acceso directo (planeación §9.3): limpia los textos (lesiones vacías
 * como `null`, equipo sin vacíos ni repetidos) y lo guarda. Volver a enviarlo reemplaza las
 * respuestas. Los topes los revisa el formulario y, en última instancia, la API.
 */
export function submitQuestionnaire(
  repo: StudentRepository,
  answers: QuestionnaireAnswers,
): Promise<Questionnaire> {
  return repo.saveQuestionnaire(normalizeAnswers(answers));
}
