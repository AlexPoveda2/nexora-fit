import type { DirectAccessPage, DirectAccessQuery } from "../domain/direct-access";

/** Lista de acceso directo del panel (`GET /admin/direct-access`), con la cookie `nxf_admin`. */
export interface DirectAccessRepository {
  /** Una página: vigentes primero y luego por vencimiento más lejano (lo ordena la API). */
  list(query: DirectAccessQuery, pageSize: number): Promise<DirectAccessPage>;
}
