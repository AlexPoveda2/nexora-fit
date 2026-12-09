import type { Overview } from "../domain/overview";
import type { LevelName, MyPlan, PlanLevel } from "../domain/plan";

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
}
