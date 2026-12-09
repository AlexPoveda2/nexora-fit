import type { Overview } from "../domain/overview";

/** Área del alumno (`/me/*`, endpoints §7). Todo exige la cookie `nxf_session`. */
export interface StudentRepository {
  /**
   * Todo lo que pinta /mis-planes en una llamada (`GET /me/overview`). Sin sesión o sin ningún
   * acceso vigente falla con `UNAUTHENTICATED` (401), que el manejo global lleva a `/acceder`.
   */
  overview(): Promise<Overview>;
}
