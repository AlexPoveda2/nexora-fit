import type { CustomPlan, NewCustomPlan, StudentMatches } from "../domain/custom-plan";

/** Planes personalizados del panel (endpoints §10.2), con la cookie `nxf_admin`. */
export interface CustomPlansRepository {
  /**
   * Buscador de alumnos (`POST /admin/keys/search`): por nombre, correo, `public_id` o código.
   * El texto va en el cuerpo, nunca en la URL (un código no debe quedar en los logs). Trae los
   * primeros resultados y el total, para pedir que se afine la búsqueda si hay más.
   */
  searchStudents(q: string): Promise<StudentMatches>;
  /**
   * Crea el plan vacío y el link de pago de un solo uso (`POST /admin/custom-plans`, 201).
   * `INVALID_CUSTOM_PLAN` (422) con `details.field`; `PAYMENT_PROVIDER_UNAVAILABLE` (503) si Wompi
   * no creó el link (no queda nada creado: se puede reintentar).
   */
  create(input: NewCustomPlan): Promise<CustomPlan>;
}
