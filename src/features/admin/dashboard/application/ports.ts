import type { SalesSummary } from "../domain/sales-summary";

/** Inicio del panel (`GET /admin/dashboard`), con la cookie `nxf_admin`. */
export interface DashboardRepository {
  /** Ventas de hoy, la semana y el mes (hora de Colombia), últimos pagos y accesos directos. */
  get(): Promise<SalesSummary>;
}
