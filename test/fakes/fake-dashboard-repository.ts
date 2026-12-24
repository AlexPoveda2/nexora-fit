import type { DashboardRepository } from "@/features/admin/dashboard/application/ports";
import type { ReportRange, SalesReport } from "@/features/admin/dashboard/domain/sales-report";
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

/**
 * Como `GET /admin/dashboard/report?range=30d` del martes 8 de diciembre de 2026: 30 días (9 de
 * noviembre a 8 de diciembre), con ventas solo algunos días.
 */
export function sampleReport(overrides: Partial<SalesReport> = {}): SalesReport {
  const start = Date.UTC(2026, 10, 9, 5);
  const day = 24 * 60 * 60 * 1000;
  const sales: Record<number, [number, number]> = {
    0: [1, 65000],
    27: [1, 240000],
    29: [2, 185000],
  };
  return {
    range: "30d",
    granularity: "day",
    current: {
      count: 4,
      totalCop: 490000,
      since: "2026-11-09T00:00:00-05:00",
      until: "2026-12-09T00:00:00-05:00",
    },
    previous: {
      count: 2,
      totalCop: 392000,
      since: "2026-10-10T00:00:00-05:00",
      until: "2026-11-09T00:00:00-05:00",
    },
    series: Array.from({ length: 30 }, (_, i) => ({
      since: new Date(start + i * day).toISOString(),
      until: new Date(start + (i + 1) * day).toISOString(),
      count: sales[i]?.[0] ?? 0,
      totalCop: sales[i]?.[1] ?? 0,
    })),
    byProduct: [
      {
        product: { id: "p-pack", slug: "pack-completo", name: "Pack completo", type: "pack" },
        count: 1,
        totalCop: 240000,
      },
      {
        product: { id: "p-box", slug: "plan-boxeo", name: "Plan Boxeo", type: "plan" },
        count: 2,
        totalCop: 170000,
      },
      {
        product: {
          id: "p-directo",
          slug: "acceso-directo",
          name: "Acceso directo",
          type: "direct_access",
        },
        count: 1,
        totalCop: 80000,
      },
    ],
    byLevel: [
      { level: "basic", count: 2, totalCop: 305000 },
      { level: "intermediate", count: 1, totalCop: 105000 },
    ],
    byDuration: [
      { months: 1, count: 2, totalCop: 170000 },
      { months: 12, count: 1, totalCop: 240000 },
    ],
    byLocation: [
      {
        country: "CO",
        count: 3,
        totalCop: 410000,
        cities: [
          { city: "Bogotá", count: 2, totalCop: 305000 },
          { city: null, count: 1, totalCop: 105000 },
        ],
      },
      { country: null, count: 1, totalCop: 80000, cities: [] },
    ],
    newStudents: 3,
    studentsTotal: 42,
    ordersByStatus: { approved: 4, declined: 1, expired: 1 },
    ...overrides,
  };
}

/** Inicio del panel en memoria. `errors[n]` hace fallar la llamada n. */
export class FakeDashboardRepository implements DashboardRepository {
  calls = 0;
  /** Los rangos que se pidieron al reporte, en orden. */
  reportCalls: ReportRange[] = [];
  private readonly summaries: SalesSummary[];
  private readonly errors: (Error | undefined)[];
  private readonly reports: Partial<Record<ReportRange, SalesReport>>;
  /** Se puede cambiar a mitad de una prueba (falla al actualizar). */
  reportError: Error | undefined;

  constructor({
    summary = sampleSummary(),
    summaries,
    errors = [],
    reports = {},
    reportError,
  }: {
    summary?: SalesSummary;
    summaries?: SalesSummary[];
    errors?: (Error | undefined)[];
    reports?: Partial<Record<ReportRange, SalesReport>>;
    reportError?: Error;
  } = {}) {
    this.summaries = summaries ?? [summary];
    this.errors = errors;
    this.reports = reports;
    this.reportError = reportError;
  }

  async report(range: ReportRange): Promise<SalesReport> {
    this.reportCalls.push(range);
    if (this.reportError) throw this.reportError;
    return this.reports[range] ?? sampleReport({ range });
  }

  async get(): Promise<SalesSummary> {
    const call = this.calls++;
    const error = this.errors[call];
    if (error) throw error;
    return this.summaries[Math.min(call, this.summaries.length - 1)]!;
  }
}
