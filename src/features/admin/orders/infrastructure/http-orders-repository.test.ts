import type { AxiosInstance } from "axios";

import { NO_ORDER_FILTERS } from "../domain/order-filters";

import { HttpOrdersRepository } from "./http-orders-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop, recortadas.
const summary = {
  id: "db5430e7-f211-42df-ba16-b74e181b9b20",
  reference: "NXF-ABAHT4",
  status: "approved",
  product: {
    id: "a4a5549b-040f-4e02-87d1-5acb6d2fe427",
    slug: "pack-completo",
    name: "Pack completo",
    type: "pack",
  },
  name: "Laura Gómez",
  email: "laura.front@correo.com",
  whatsapp: null,
  amount_cop: 80000,
  credit_cop: 160000,
  amount_mismatch: false,
  payment_link: false,
  created_at: "2026-12-09T03:17:01.905890Z",
  approved_at: "2026-12-09T03:17:03.629414Z",
};

const detail = {
  ...summary,
  accepted_terms_version: "2026-10",
  access_days: 365,
  created_key: false,
  access_email_sent_at: "2026-12-09T03:17:03.650006Z",
  payment_link_url: null,
  payment_link_expires_at: null,
  void_reason: null,
  voided_at: null,
  key: { id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966", public_id: "FRLAU2", name: "Laura Gómez" },
  entitlements: [
    {
      id: "2c06ea0e-df56-477f-812c-a8d047e4df1e",
      type: "plan",
      plan: { id: "684e3dbe-f4cb-4384-a61c-363f40760325", slug: "running", name: "Running" },
      starts_at: "2026-12-09T03:17:03.632084Z",
      ends_at: "2027-12-09T03:17:03.632084Z",
      revoked: false,
    },
  ],
  wompi_events: [
    {
      id: "fd56a446-5484-4e2b-802f-a3bdd19ab8d5",
      received_at: "2026-12-09T03:17:03.651043Z",
      checksum_ok: true,
      processed: true,
      event: "transaction.updated",
      source: null,
      transaction_id: "review-1796786223",
      status: "APPROVED",
      amount_cop: 80000,
      payment_method_type: null,
      payload: { event: "transaction.updated", timestamp: 1796786223 },
    },
  ],
  wompi_events_total: 1,
};

function setup(data: unknown) {
  const get = jest.fn().mockResolvedValue({ data });
  return { get, repo: new HttpOrdersRepository({ get } as unknown as AxiosInstance) };
}

describe("HttpOrdersRepository", () => {
  it("pide la página sin filtros vacíos", async () => {
    const { get, repo } = setup({ items: [summary], total: 1, page: 1, page_size: 20 });

    const page = await repo.list(NO_ORDER_FILTERS, 20);

    expect(get).toHaveBeenCalledWith("/api/v1/admin/orders", {
      params: { page: 1, page_size: 20 },
    });
    expect(page.items[0]).toMatchObject({
      reference: "NXF-ABAHT4",
      status: "approved",
      amountCop: 80000,
      creditCop: 160000,
      approvedAt: "2026-12-09T03:17:03.629414Z",
    });
  });

  it("manda cada filtro con el nombre de la API (el producto por su UUID)", async () => {
    const { get, repo } = setup({ items: [], total: 0, page: 2, page_size: 20 });

    await repo.list(
      {
        q: "laura",
        status: "approved",
        productId: "a4a5549b-040f-4e02-87d1-5acb6d2fe427",
        from: "2026-12-01",
        to: "2026-12-08",
        page: 2,
      },
      20,
    );

    expect(get).toHaveBeenCalledWith("/api/v1/admin/orders", {
      params: {
        page: 2,
        page_size: 20,
        q: "laura",
        status: "approved",
        product: "a4a5549b-040f-4e02-87d1-5acb6d2fe427",
        from: "2026-12-01",
        to: "2026-12-08",
      },
    });
  });

  it("un estado que el front no conoce llega como null", async () => {
    const { repo } = setup({
      items: [{ ...summary, status: "chargeback" }],
      total: 1,
      page: 1,
      page_size: 20,
    });

    const page = await repo.list(NO_ORDER_FILTERS, 20);

    expect(page.items[0]?.status).toBeNull();
  });

  it("mapea el detalle con la llave, los accesos y los eventos de Wompi", async () => {
    const { get, repo } = setup(detail);

    const order = await repo.get("db5430e7-f211-42df-ba16-b74e181b9b20");

    expect(get).toHaveBeenCalledWith("/api/v1/admin/orders/db5430e7-f211-42df-ba16-b74e181b9b20");
    expect(order.key).toEqual({
      id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
      publicId: "FRLAU2",
      name: "Laura Gómez",
    });
    expect(order.entitlements[0]).toMatchObject({ planName: "Running", revoked: false });
    expect(order.wompiEvents[0]).toMatchObject({
      checksumOk: true,
      processed: true,
      event: "transaction.updated",
      source: null,
      status: "APPROVED",
      amountCop: 80000,
    });
    expect(order.wompiEventsTotal).toBe(1);
    expect(order.accessDays).toBe(365);
  });

  it("lista los productos para el filtro", async () => {
    const { get, repo } = setup([
      {
        id: "52bf697b-c12e-4284-a631-881fa3a088a2",
        slug: "plan-boxeo",
        name: "Plan Boxeo",
        type: "plan",
        price_cop: 160000,
        access_days: 365,
        active: true,
      },
    ]);

    expect(await repo.products()).toEqual([
      { id: "52bf697b-c12e-4284-a631-881fa3a088a2", name: "Plan Boxeo" },
    ]);
    expect(get).toHaveBeenCalledWith("/api/v1/admin/products");
  });
});
