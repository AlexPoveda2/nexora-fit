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

// Respuesta real de `GET /admin/dashboard/report?range=13w` (API de la rama, recortada).
const reportResponse = {
  timezone: "America/Bogota",
  range: "13w",
  granularity: "week",
  current: {
    count: 24,
    total_cop: 1465000,
    since: "2026-09-28T00:00:00-05:00",
    until: "2026-12-28T00:00:00-05:00",
  },
  previous: {
    count: 17,
    total_cop: 1580000,
    since: "2026-06-29T00:00:00-05:00",
    until: "2026-09-28T00:00:00-05:00",
  },
  series: [
    {
      since: "2026-09-28T00:00:00-05:00",
      until: "2026-10-05T00:00:00-05:00",
      count: 2,
      total_cop: 50000,
    },
  ],
  by_product: [
    {
      product: {
        id: "3db4b67e-cb35-43dc-a1c6-8284d7bda656",
        slug: "plan-calistenia",
        name: "Plan Calistenia",
        type: "plan",
      },
      count: 10,
      total_cop: 520000,
    },
    { product: null, count: 1, total_cop: 25000 },
  ],
  by_level: [
    { level: "basic", count: 10, total_cop: 605000 },
    { level: null, count: 1, total_cop: 160000 },
  ],
  by_duration: [
    { months: 1, count: 15, total_cop: 405000 },
    { months: null, count: 1, total_cop: 90000 },
  ],
  by_location: [
    {
      country: "CO",
      count: 15,
      total_cop: 900000,
      cities: [
        { city: "Cartagena", count: 10, total_cop: 600000 },
        { city: null, count: 5, total_cop: 300000 },
      ],
    },
    { country: null, count: 4, total_cop: 160000, cities: [] },
  ],
  new_students: 20,
  students_total: 59,
  orders_by_status: { expired: 3, declined: 4, approved: 24 },
};

describe("HttpDashboardRepository", () => {
  it("pide el reporte del rango y lo mapea a camelCase", async () => {
    const get = jest.fn().mockResolvedValue({ data: reportResponse });
    const repo = new HttpDashboardRepository({ get } as unknown as AxiosInstance);

    const report = await repo.report("13w");

    expect(get).toHaveBeenCalledWith("/api/v1/admin/dashboard/report", {
      params: { range: "13w" },
    });
    expect(report).toEqual({
      range: "13w",
      granularity: "week",
      current: {
        count: 24,
        totalCop: 1465000,
        since: "2026-09-28T00:00:00-05:00",
        until: "2026-12-28T00:00:00-05:00",
      },
      previous: {
        count: 17,
        totalCop: 1580000,
        since: "2026-06-29T00:00:00-05:00",
        until: "2026-09-28T00:00:00-05:00",
      },
      series: [
        {
          since: "2026-09-28T00:00:00-05:00",
          until: "2026-10-05T00:00:00-05:00",
          count: 2,
          totalCop: 50000,
        },
      ],
      byProduct: [
        {
          product: {
            id: "3db4b67e-cb35-43dc-a1c6-8284d7bda656",
            slug: "plan-calistenia",
            name: "Plan Calistenia",
            type: "plan",
          },
          count: 10,
          totalCop: 520000,
        },
        { product: null, count: 1, totalCop: 25000 },
      ],
      byLevel: [
        { level: "basic", count: 10, totalCop: 605000 },
        { level: null, count: 1, totalCop: 160000 },
      ],
      byDuration: [
        { months: 1, count: 15, totalCop: 405000 },
        { months: null, count: 1, totalCop: 90000 },
      ],
      byLocation: [
        {
          country: "CO",
          count: 15,
          totalCop: 900000,
          cities: [
            { city: "Cartagena", count: 10, totalCop: 600000 },
            { city: null, count: 5, totalCop: 300000 },
          ],
        },
        { country: null, count: 4, totalCop: 160000, cities: [] },
      ],
      newStudents: 20,
      studentsTotal: 59,
      ordersByStatus: { expired: 3, declined: 4, approved: 24 },
    });
  });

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
