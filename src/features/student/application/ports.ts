import type { DirectAccessDetail, Overview } from "../domain/overview";
import type { LevelName, MyPlan, PlanLevel } from "../domain/plan";
import type { Questionnaire, QuestionnaireAnswers } from "../domain/questionnaire";
import type { TechniqueCategory } from "../domain/techniques";

/** Área del alumno (`/me/*`, endpoints §7). Todo exige la cookie `nxf_session`. */
export interface StudentRepository {
  /**
   * Todo lo que pinta /mis-planes en una llamada (`GET /me/overview`). Sin sesión o sin ningún
   * acceso vigente falla con `UNAUTHENTICATED` (401), que el manejo global lleva a `/acceder`.
   */
  overview(): Promise<Overview>;
  /**
   * Encabezado y resumen de niveles de un plan con acceso vigente (`GET /me/plans/{slug}`). Falla
   * con `NO_ACCESS` (403) si no lo tiene vigente **o si el slug no existe** (no hay 404).
   */
  plan(slug: string): Promise<MyPlan>;
  /**
   * El nivel completo: semanas, días, bloques y ejercicios (`GET /me/plans/{slug}/levels/{level}`).
   * Falla con `NO_ACCESS` (403) igual que `plan` y con `NOT_FOUND` (404) si el plan no tiene ese
   * nivel (p. ej. `basic` en un personalizado).
   */
  level(slug: string, level: LevelName): Promise<PlanLevel>;
  /**
   * Marca un día como completado (`PUT /me/progress/{day_id}`, 204). Idempotente: repetirlo no
   * cambia la fecha. `NO_ACCESS` (403) si el día es de un plan sin acceso vigente o no existe.
   */
  markDay(dayId: string): Promise<void>;
  /**
   * Videos listos del plan por categoría, en el orden del deporte
   * (`GET /me/plans/{slug}/techniques`). `NO_ACCESS` (403) igual que `plan`.
   */
  techniques(slug: string): Promise<TechniqueCategory[]>;
  /** Lo desmarca (`DELETE /me/progress/{day_id}`, 204). Idempotente, mismos errores. */
  unmarkDay(dayId: string): Promise<void>;
  /**
   * El cuestionario enviado, para precargar el formulario (`GET /me/questionnaire`). `null` si
   * todavía no lo ha enviado (la API responde 404). Funciona aunque el acceso directo haya vencido.
   */
  getQuestionnaire(): Promise<Questionnaire | null>;
  /**
   * Envía o reemplaza el cuestionario (`PUT /me/questionnaire`). `NO_ACCESS` (403) sin acceso
   * directo vigente; `INVALID_QUESTIONNAIRE` (422) con `details.field` si un campo está fuera de
   * rango.
   */
  saveQuestionnaire(answers: QuestionnaireAnswers): Promise<Questionnaire>;
  /**
   * Estado del acceso directo con el enlace de WhatsApp a Sam (`GET /me/direct-access`). Si nunca
   * lo compró responde igual (inactivo, sin enlace), no con un error.
   */
  directAccess(): Promise<DirectAccessDetail>;
}
