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
  level: "intermediate",
  level_discount_cop: 56000,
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
      level: "intermediate",
      levelDiscountCop: 56000,
      approvedAt: "2026-12-09T03:17:03.629414Z",
    });
  });

  it("sin nivel (acceso directo, personalizado o de antes de los niveles) o uno desconocido: null", async () => {
    const { repo } = setup({
      items: [
        { ...summary, level: null, level_discount_cop: 0 },
        { ...summary, level: "advanced" },
      ],
      total: 2,
      page: 1,
      page_size: 20,
    });

    const page = await repo.list(NO_ORDER_FILTERS, 20);

    expect(page.items.map((item) => [item.level, item.levelDiscountCop])).toEqual([
      [null, 0],
      [null, 56000],
    ]);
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

  it("anula con el estado y el motivo, y mapea lo que cambió", async () => {
    const post = jest.fn().mockResolvedValue({
      data: {
        order: {
          ...detail,
          status: "refunded",
          void_reason: "Prueba",
          voided_at: "2026-12-09T04:09:48Z",
        },
        revoked_entitlements: 1,
        moved_entitlements: 0,
        returned_credit_cop: 0,
        cancelled_credits: [
          {
            id: "3a35149f-0eb0-45c4-897e-01d1c3afb3c4",
            kind: "direct_access",
            amount_cop: 80000,
            state: "available",
            used_by: null,
          },
        ],
      },
    });
    const repo = new HttpOrdersRepository({ post } as unknown as AxiosInstance);

    const result = await repo.void("o-1", { status: "refunded", reason: "Prueba" });

    expect(post).toHaveBeenCalledWith("/api/v1/admin/orders/o-1/void", {
      status: "refunded",
      reason: "Prueba",
    });
    expect(result.order.status).toBe("refunded");
    expect(result.order.voidReason).toBe("Prueba");
    expect(result.revokedEntitlements).toBe(1);
    expect(result.cancelledCredits).toEqual([
      {
        id: "3a35149f-0eb0-45c4-897e-01d1c3afb3c4",
        kind: "direct_access",
        amountCop: 80000,
        state: "available",
        usedBy: null,
      },
    ]);
  });

  it("concilia sin cuerpo y mapea lo que dijo Wompi", async () => {
    const post = jest.fn().mockResolvedValue({
      data: {
        order: detail,
        wompi: { transaction_id: "t-1", status: "APPROVED", amount_cop: 80000 },
        changed: true,
        needs_review: false,
      },
    });
    const repo = new HttpOrdersRepository({ post } as unknown as AxiosInstance);

    const result = await repo.reconcile("o-1");

    expect(post).toHaveBeenCalledWith("/api/v1/admin/orders/o-1/reconcile");
    expect(result.wompi).toEqual({ transactionId: "t-1", status: "APPROVED", amountCop: 80000 });
    expect(result).toMatchObject({ changed: true, needsReview: false });
  });

  it("concilia una orden que Wompi no conoce (wompi: null)", async () => {
    const post = jest.fn().mockResolvedValue({
      data: { order: detail, wompi: null, changed: false, needs_review: false },
    });
    const repo = new HttpOrdersRepository({ post } as unknown as AxiosInstance);

    expect((await repo.reconcile("o-1")).wompi).toBeNull();
  });
});
