import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { DashboardRepository } from "../application/ports";
import type { ReportRange, SalesReport } from "../domain/sales-report";
import type { SalesPeriod, SalesSummary } from "../domain/sales-summary";

type Schemas = components["schemas"];
type DashboardResponse = Schemas["SalesDashboardResponse"];
type ReportResponse = Schemas["SalesReportResponse"];

function toPeriod(data: Schemas["SalesTotalSchema"]): SalesPeriod {
  return { count: data.count, totalCop: data.total_cop, since: data.since, until: data.until };
}

// Panel de admin: la cookie nxf_admin viaja por el proxy /api/v1 (guía front §5.4). La respuesta
// trae correos de alumnos: este adaptador no registra nada de ella.
export class HttpDashboardRepository implements DashboardRepository {
  constructor(private readonly http: AxiosInstance) {}

  async get(): Promise<SalesSummary> {
    const { data } = await this.http.get<DashboardResponse>("/api/v1/admin/dashboard");
    return {
      today: toPeriod(data.today),
      week: toPeriod(data.week),
      month: toPeriod(data.month),
      recentPayments: data.recent_payments.map((payment) => ({
        orderId: payment.order_id,
        reference: payment.reference,
        productName: payment.product?.name ?? null,
        name: payment.name,
        email: payment.email,
        amountCop: payment.amount_cop,
        paidAt: payment.paid_at,
      })),
      directAccessActive: data.direct_access_active,
      awaitingAuthorization: data.awaiting_authorization,
    };
  }

  async report(range: ReportRange): Promise<SalesReport> {
    const { data } = await this.http.get<ReportResponse>("/api/v1/admin/dashboard/report", {
      params: { range },
    });
    return {
      range: data.range,
      granularity: data.granularity,
      current: toPeriod(data.current),
      previous: toPeriod(data.previous),
      series: data.series.map((bucket) => ({
        since: bucket.since,
        until: bucket.until,
        count: bucket.count,
        totalCop: bucket.total_cop,
      })),
      byProduct: data.by_product.map((row) => ({
        product: row.product
          ? {
              id: row.product.id,
              slug: row.product.slug,
              name: row.product.name,
              type: row.product.type,
            }
          : null,
        count: row.count,
        totalCop: row.total_cop,
      })),
      byLevel: data.by_level.map((row) => ({
        level: row.level ?? null,
        count: row.count,
        totalCop: row.total_cop,
      })),
      byDuration: data.by_duration.map((row) => ({
        months: row.months ?? null,
        count: row.count,
        totalCop: row.total_cop,
      })),
      byLocation: data.by_location.map((row) => ({
        country: row.country ?? null,
        count: row.count,
        totalCop: row.total_cop,
        cities: row.cities.map((city) => ({
          city: city.city ?? null,
          count: city.count,
          totalCop: city.total_cop,
        })),
      })),
      newStudents: data.new_students,
      studentsTotal: data.students_total,
      ordersByStatus: data.orders_by_status,
    };
  }
}
