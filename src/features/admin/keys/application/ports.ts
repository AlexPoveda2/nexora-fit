import type { KeyDetail, KeyPage } from "../domain/key";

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
}
