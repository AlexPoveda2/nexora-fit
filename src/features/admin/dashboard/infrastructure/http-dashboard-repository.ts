import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { DashboardRepository } from "../application/ports";
import type { SalesPeriod, SalesSummary } from "../domain/sales-summary";

type Schemas = components["schemas"];
type DashboardResponse = Schemas["SalesDashboardResponse"];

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
}
