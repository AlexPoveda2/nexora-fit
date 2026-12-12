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
  /** Todos los planes personalizados, del más reciente al más viejo (sin paginar). */
  list(): Promise<CustomPlan[]>;
  /**
   * La bandeja «Por autorizar» (`?access_status=awaiting_authorization`, politicas.md `ADM-5`):
   * los pagados que esperan a Sam, del que más lleva esperando al que menos.
   */
  listAwaiting(): Promise<CustomPlan[]>;
  /** Un plan (`NOT_FOUND` si no existe). */
  get(id: string): Promise<CustomPlan>;
  /**
   * Otro link de pago para un plan cuyo link venció (`POST /admin/custom-plans/{id}/payment-link`,
   * 201 con el plan ya con el link nuevo). 409 `PAYMENT_LINK_NOT_RENEWABLE` con `details.reason`;
   * 503 `PAYMENT_PROVIDER_UNAVAILABLE`.
   */
  renewLink(id: string): Promise<CustomPlan>;
  /**
   * Habilita el plan que el alumno ya pagó (`POST /admin/custom-plans/{id}/authorize`,
   * politicas.md `PER-3`, `PER-4`): el mes empieza ahora, se publica y al alumno le llega un correo.
   * 409 `NOTHING_TO_AUTHORIZE` si ya no hay un pago esperando.
   */
  authorize(id: string): Promise<CustomPlan>;
}
