import type { KeyDetail, KeyPage, KeySummary } from "../domain/key";
import type {
  ContactChanges,
  CourtesyInput,
  PlanOption,
  RegenerateResult,
} from "../domain/key-actions";

export type KeySearchQuery = { q: string; page: number };

/** Alumnos del panel (`/admin/keys`), con la cookie `nxf_admin`. */
export interface KeysRepository {
  /**
   * Busca por código de acceso, `public_id`, nombre o correo; sin texto, lista todas. Siempre por
   * `POST /admin/keys/search`: el texto (que puede ser un código) va en el cuerpo, nunca en la URL.
   */
  search(query: KeySearchQuery, pageSize: number): Promise<KeyPage>;
  /** La llave con accesos, dispositivos, órdenes, créditos y cuestionario. 404 si no existe. */
  get(id: string): Promise<KeyDetail>;
  /**
   * Cambia solo lo que llega. 409 `EMAIL_TAKEN` (`details.key_id`); 422 `INVALID_CUSTOMER_DATA`
   * (`details.field`). El código no cambia.
   */
  updateContact(id: string, changes: ContactChanges): Promise<KeySummary>;
  /** Reenvía el mismo código a su correo. 503 `EMAIL_NOT_SENT` (se puede reintentar). */
  resendCode(id: string): Promise<{ email: string }>;
  /** Código nuevo (nunca viene en la respuesta), cierra todas las sesiones y lo envía. */
  regenerateCode(id: string): Promise<RegenerateResult>;
  /** Cierra todas las sesiones (sin `sessionId`) o una. Devuelve cuántas cerró. */
  closeSessions(id: string, sessionId?: string): Promise<number>;
  /** Cortesía: un plan o el acceso directo por N días. Devuelve el detalle completo. */
  grantCourtesy(id: string, input: CourtesyInput): Promise<KeyDetail>;
  /**
   * Ajusta el último día de un acceso (`until`, Colombia) o lo revoca. Devuelve el detalle
   * completo. 422 `INVALID_ENTITLEMENT`; 409 `ENTITLEMENT_REVOKED`.
   */
  updateEntitlement(
    entitlementId: string,
    change: { until: string } | { revoked: true },
  ): Promise<KeyDetail>;
  /** Los planes, para elegir el de la cortesía. */
  plans(): Promise<PlanOption[]>;
}
