import type { ReportRange, SalesReport } from "../domain/sales-report";
import type { SalesSummary } from "../domain/sales-summary";

/** Inicio del panel (`GET /admin/dashboard` y su reporte), con la cookie `nxf_admin`. */
export interface DashboardRepository {
  /** Ventas de hoy, la semana y el mes (hora de Colombia), últimos pagos y accesos directos. */
  get(): Promise<SalesSummary>;
  /** Las gráficas de un rango: serie de ingresos y repartos (`GET /admin/dashboard/report`). */
  report(range: ReportRange): Promise<SalesReport>;
}
