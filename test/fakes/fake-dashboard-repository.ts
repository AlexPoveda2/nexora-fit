import type { DashboardRepository } from "@/features/admin/dashboard/application/ports";
import type { RecentPayment, SalesSummary } from "@/features/admin/dashboard/domain/sales-summary";

export function samplePayment(overrides: Partial<RecentPayment> = {}): RecentPayment {
  return {
    orderId: "22a640e1-9e14-480e-bcd3-63a0194b91f2",
    reference: "NXF-E2XRCM",
    productName: "Plan Boxeo",
    name: "Laura Gómez",
    email: "laura@correo.com",
    amountCop: 160000,
    paidAt: "2026-12-08T19:30:00Z",
    ...overrides,
  };
}

/** Como una respuesta real de `GET /admin/dashboard` (martes 8 de diciembre de 2026; la semana empezó el lunes 7). */
export function sampleSummary(overrides: Partial<SalesSummary> = {}): SalesSummary {
  return {
    today: {
      count: 2,
      totalCop: 240000,
      since: "2026-12-08T00:00:00-05:00",
      until: "2026-12-09T00:00:00-05:00",
    },
    week: {
      count: 3,
      totalCop: 400000,
      since: "2026-12-07T00:00:00-05:00",
      until: "2026-12-14T00:00:00-05:00",
    },
    month: {
      count: 12,
      totalCop: 1920000,
      since: "2026-12-01T00:00:00-05:00",
      until: "2027-01-01T00:00:00-05:00",
    },
    recentPayments: [samplePayment()],
    directAccessActive: 5,
    awaitingAuthorization: 2,
    ...overrides,
  };
}

/** Inicio del panel en memoria. `errors[n]` hace fallar la llamada n. */
export class FakeDashboardRepository implements DashboardRepository {
  calls = 0;
  private readonly summaries: SalesSummary[];
  private readonly errors: (Error | undefined)[];

  constructor({
    summary = sampleSummary(),
    summaries,
    errors = [],
  }: { summary?: SalesSummary; summaries?: SalesSummary[]; errors?: (Error | undefined)[] } = {}) {
    this.summaries = summaries ?? [summary];
    this.errors = errors;
  }

  async get(): Promise<SalesSummary> {
    const call = this.calls++;
    const error = this.errors[call];
    if (error) throw error;
    return this.summaries[Math.min(call, this.summaries.length - 1)]!;
  }
}
