import type { AxiosInstance } from "axios";

import { HttpDashboardRepository } from "./http-dashboard-repository";

// Prueba de contrato (guía front §11.2): respuesta real de la API local de develop, recortada.
const dashboardResponse = {
  timezone: "America/Bogota",
  today: {
    count: 2,
    total_cop: 240000,
    since: "2026-12-08T00:00:00-05:00",
    until: "2026-12-09T00:00:00-05:00",
  },
  week: {
    count: 3,
    total_cop: 400000,
    since: "2026-12-07T00:00:00-05:00",
    until: "2026-12-14T00:00:00-05:00",
  },
  month: {
    count: 4,
    total_cop: 560000,
    since: "2026-12-01T00:00:00-05:00",
    until: "2027-01-01T00:00:00-05:00",
  },
  recent_payments: [
    {
      order_id: "22a640e1-9e14-480e-bcd3-63a0194b91f2",
      reference: "NXF-E2XRCM",
      product: { slug: "plan-calistenia", name: "Plan Calistenia" },
      name: "Laura Gómez",
      email: "laura.front@correo.com",
      amount_cop: 160000,
      paid_at: "2026-12-09T03:25:27.176367Z",
    },
    {
      order_id: "db5430e7-f211-42df-ba16-b74e181b9b20",
      reference: "NXF-ABAHT4",
      product: null,
      name: null,
      email: "vieja@correo.com",
      amount_cop: 80000,
      paid_at: "2026-12-09T03:17:03.629414Z",
    },
  ],
  direct_access_active: 4,
  awaiting_authorization: 2,
};

describe("HttpDashboardRepository", () => {
  it("pide el inicio del panel y lo mapea a camelCase", async () => {
    const get = jest.fn().mockResolvedValue({ data: dashboardResponse });
    const repo = new HttpDashboardRepository({ get } as unknown as AxiosInstance);

    const summary = await repo.get();

    expect(get).toHaveBeenCalledWith("/api/v1/admin/dashboard");
    expect(summary.today).toEqual({
      count: 2,
      totalCop: 240000,
      since: "2026-12-08T00:00:00-05:00",
      until: "2026-12-09T00:00:00-05:00",
    });
    expect(summary.month.totalCop).toBe(560000);
    expect(summary.directAccessActive).toBe(4);
    expect(summary.awaitingAuthorization).toBe(2);
    expect(summary.recentPayments[0]).toEqual({
      orderId: "22a640e1-9e14-480e-bcd3-63a0194b91f2",
      reference: "NXF-E2XRCM",
      productName: "Plan Calistenia",
      name: "Laura Gómez",
      email: "laura.front@correo.com",
      amountCop: 160000,
      paidAt: "2026-12-09T03:25:27.176367Z",
    });
  });

  it("tolera un producto borrado y una orden vieja sin nombre", async () => {
    const get = jest.fn().mockResolvedValue({ data: dashboardResponse });
    const repo = new HttpDashboardRepository({ get } as unknown as AxiosInstance);

    const { recentPayments } = await repo.get();

    expect(recentPayments[1]).toMatchObject({ productName: null, name: null });
  });
});
