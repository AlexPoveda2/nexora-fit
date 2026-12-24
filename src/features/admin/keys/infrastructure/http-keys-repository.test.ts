import type { AxiosInstance } from "axios";

import { HttpKeysRepository } from "./http-keys-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop, recortadas.
const summary = {
  id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
  public_id: "FRLAU2",
  name: "Laura Gómez",
  email: "laura.front@correo.com",
  whatsapp: null,
  created_at: "2026-12-09T02:22:19.845492Z",
  active: true,
  expires_at: "2027-12-14T03:18:21.911408Z",
};

const detail = {
  ...summary,
  entitlements: [
    {
      id: "7962189a-4a55-4128-9852-9667ef6f0e8f",
      type: "plan",
      plan: {
        id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
        slug: "boxeo",
        name: "Boxeo",
        is_custom: false,
      },
      order: { id: "ab899718-de0a-405c-8c0c-f0610d9638ef", reference: "NXF-6CXA92" },
      starts_at: "2026-12-09T04:09:39.666162Z",
      ends_at: "2027-12-09T04:09:39.666162Z",
      revoked: true,
      active: false,
      level: "intermediate",
      awaiting_authorization_since: null,
    },
    {
      id: "0e6b4c1d-36a2-4b8f-9d0c-58f1f0a9a001",
      type: "direct_access",
      plan: null,
      order: null,
      starts_at: "2026-11-29T05:00:00Z",
      ends_at: "2026-12-11T05:00:00Z",
      revoked: false,
      active: true,
      level: null,
      awaiting_authorization_since: "2026-12-10T15:00:00Z",
    },
  ],
  sessions: [
    {
      id: "eb2865ca-0bab-4a4c-9ff3-8660bf33cb84",
      device:
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36",
      ip: "127.0.0.1",
      created_at: "2026-12-09T03:25:18.227637Z",
      last_used_at: "2026-12-09T03:25:29.032287Z",
    },
  ],
  orders: [
    {
      id: "22a640e1-9e14-480e-bcd3-63a0194b91f2",
      reference: "NXF-E2XRCM",
      status: "approved",
      product: {
        id: "028c3444-7adb-4235-9c92-3f702464911d",
        slug: "plan-calistenia",
        name: "Plan Calistenia",
        type: "plan",
      },
      amount_cop: 160000,
      created_at: "2026-12-09T03:25:25.468294Z",
      approved_at: "2026-12-09T03:25:27.176367Z",
    },
  ],
  orders_truncated: false,
  credits: [
    {
      id: "944c155b-694c-4441-8c34-447a43b761ce",
      kind: "pack_upgrade",
      amount_cop: 160000,
      expires_at: "2027-12-14T02:22:19.823994Z",
      state: "consumed",
      origin: { id: "e4227bc4-327a-4519-95a5-90a8632ddc42", reference: "NXF-NAKP24" },
      used_by: { id: "db5430e7-f211-42df-ba16-b74e181b9b20", reference: "NXF-ABAHT4" },
    },
  ],
  questionnaire: {
    goal: "Bajar de peso",
    sports: ["BOX"],
    level: "basic",
    days_available: 3,
    injuries: null,
    equipment: ["Lazo"],
    age: 30,
    submitted_at: "2026-12-09T02:30:00Z",
    updated_at: "2026-12-09T02:30:00Z",
  },
};

describe("HttpKeysRepository", () => {
  it("busca por POST con el texto en el cuerpo, nunca en la URL", async () => {
    const post = jest.fn().mockResolvedValue({
      data: { items: [summary], total: 1, page: 1, page_size: 20, by_code: true },
    });
    const repo = new HttpKeysRepository({ post } as unknown as AxiosInstance);

    const page = await repo.search({ q: "NXF-7KQ4-P9DM", page: 1 }, 20);

    expect(post).toHaveBeenCalledWith("/api/v1/admin/keys/search", {
      q: "NXF-7KQ4-P9DM",
      page: 1,
      page_size: 20,
    });
    expect(page).toEqual({
      items: [
        {
          id: summary.id,
          publicId: "FRLAU2",
          name: "Laura Gómez",
          email: "laura.front@correo.com",
          whatsapp: null,
          createdAt: summary.created_at,
          active: true,
          expiresAt: summary.expires_at,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      byCode: true,
    });
  });

  it("sin texto lista todas (no manda q)", async () => {
    const post = jest.fn().mockResolvedValue({
      data: { items: [], total: 0, page: 2, page_size: 20, by_code: false },
    });
    const repo = new HttpKeysRepository({ post } as unknown as AxiosInstance);

    await repo.search({ q: "", page: 2 }, 20);

    expect(post).toHaveBeenCalledWith("/api/v1/admin/keys/search", { page: 2, page_size: 20 });
  });

  it("mapea el detalle con accesos, dispositivos, órdenes, créditos y cuestionario", async () => {
    const get = jest.fn().mockResolvedValue({ data: detail });
    const repo = new HttpKeysRepository({ get } as unknown as AxiosInstance);

    const key = await repo.get(summary.id);

    expect(get).toHaveBeenCalledWith(`/api/v1/admin/keys/${summary.id}`);
    expect(key.publicId).toBe("FRLAU2");
    expect(key.entitlements).toEqual([
      {
        id: "7962189a-4a55-4128-9852-9667ef6f0e8f",
        type: "plan",
        plan: {
          id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
          slug: "boxeo",
          name: "Boxeo",
          isCustom: false,
        },
        order: { id: "ab899718-de0a-405c-8c0c-f0610d9638ef", reference: "NXF-6CXA92" },
        startsAt: "2026-12-09T04:09:39.666162Z",
        endsAt: "2027-12-09T04:09:39.666162Z",
        revoked: true,
        active: false,
        level: "intermediate",
        awaitingAuthorizationSince: null,
      },
      expect.objectContaining({
        type: "direct_access",
        plan: null,
        order: null,
        active: true,
        level: null,
        awaitingAuthorizationSince: "2026-12-10T15:00:00Z",
      }),
    ]);
    expect(key.sessions[0]).toEqual({
      id: "eb2865ca-0bab-4a4c-9ff3-8660bf33cb84",
      device: detail.sessions[0]!.device,
      ip: "127.0.0.1",
      createdAt: "2026-12-09T03:25:18.227637Z",
      lastUsedAt: "2026-12-09T03:25:29.032287Z",
    });
    expect(key.orders).toEqual([
      {
        id: "22a640e1-9e14-480e-bcd3-63a0194b91f2",
        reference: "NXF-E2XRCM",
        status: "approved",
        productName: "Plan Calistenia",
        amountCop: 160000,
        createdAt: "2026-12-09T03:25:25.468294Z",
        approvedAt: "2026-12-09T03:25:27.176367Z",
      },
    ]);
    expect(key.ordersTruncated).toBe(false);
    expect(key.credits).toEqual([
      {
        id: "944c155b-694c-4441-8c34-447a43b761ce",
        kind: "pack_upgrade",
        amountCop: 160000,
        expiresAt: "2027-12-14T02:22:19.823994Z",
        state: "consumed",
        origin: { id: "e4227bc4-327a-4519-95a5-90a8632ddc42", reference: "NXF-NAKP24" },
        usedBy: { id: "db5430e7-f211-42df-ba16-b74e181b9b20", reference: "NXF-ABAHT4" },
      },
    ]);
    expect(key.questionnaire).toEqual({
      goal: "Bajar de peso",
      sports: ["BOX"],
      level: "basic",
      daysAvailable: 3,
      injuries: null,
      equipment: ["Lazo"],
      age: 30,
      submittedAt: "2026-12-09T02:30:00Z",
      updatedAt: "2026-12-09T02:30:00Z",
    });
  });

  it("una orden sin producto y una llave sin cuestionario", async () => {
    const get = jest.fn().mockResolvedValue({
      data: {
        ...detail,
        orders: [{ ...detail.orders[0], product: null }],
        questionnaire: null,
      },
    });
    const repo = new HttpKeysRepository({ get } as unknown as AxiosInstance);

    const key = await repo.get(summary.id);

    expect(key.orders[0]!.productName).toBeNull();
    expect(key.questionnaire).toBeNull();
  });

  it("edita el contacto mandando solo lo que cambió", async () => {
    const patch = jest.fn().mockResolvedValue({ data: { ...summary, whatsapp: "+573009998877" } });
    const repo = new HttpKeysRepository({ patch } as unknown as AxiosInstance);

    const updated = await repo.updateContact(summary.id, { whatsapp: "300 999 8877" });

    expect(patch).toHaveBeenCalledWith(`/api/v1/admin/keys/${summary.id}`, {
      whatsapp: "300 999 8877",
    });
    expect(updated.whatsapp).toBe("+573009998877");
  });

  it("reenvía y regenera el código (la respuesta nunca trae el código)", async () => {
    const post = jest
      .fn()
      .mockResolvedValueOnce({ data: { email: "laura.front@correo.com" } })
      .mockResolvedValueOnce({
        data: { email: "laura.front@correo.com", email_sent: false, revoked_sessions: 3 },
      });
    const repo = new HttpKeysRepository({ post } as unknown as AxiosInstance);

    expect(await repo.resendCode(summary.id)).toEqual({ email: "laura.front@correo.com" });
    expect(await repo.regenerateCode(summary.id)).toEqual({
      email: "laura.front@correo.com",
      emailSent: false,
      revokedSessions: 3,
    });
    expect(post.mock.calls).toEqual([
      [`/api/v1/admin/keys/${summary.id}/resend-code`],
      [`/api/v1/admin/keys/${summary.id}/regenerate-code`],
    ]);
  });

  it("cierra todas las sesiones o una", async () => {
    const del = jest
      .fn()
      .mockResolvedValueOnce({ data: { revoked_sessions: 2 } })
      .mockResolvedValueOnce({ data: { revoked_sessions: 1 } });
    const repo = new HttpKeysRepository({ delete: del } as unknown as AxiosInstance);

    expect(await repo.closeSessions(summary.id)).toBe(2);
    expect(await repo.closeSessions(summary.id, "s-1")).toBe(1);
    expect(del.mock.calls).toEqual([
      [`/api/v1/admin/keys/${summary.id}/sessions`],
      [`/api/v1/admin/keys/${summary.id}/sessions/s-1`],
    ]);
  });

  it("da una cortesía (plan con plan_id y nivel; acceso directo sin ellos) y devuelve el detalle", async () => {
    const post = jest.fn().mockResolvedValue({ data: detail });
    const repo = new HttpKeysRepository({ post } as unknown as AxiosInstance);
    const box = { id: "p-1", name: "Boxeo", isCustom: false, keyId: null };
    const mine = { id: "p-2", name: "Plan de Laura", isCustom: true, keyId: summary.id };

    const key = await repo.grantCourtesy(summary.id, {
      type: "plan",
      plan: box,
      level: "intermediate",
      days: 30,
    });
    await repo.grantCourtesy(summary.id, { type: "plan", plan: mine, level: null, days: 15 });
    await repo.grantCourtesy(summary.id, {
      type: "direct_access",
      plan: null,
      level: null,
      days: 7,
    });

    const url = `/api/v1/admin/keys/${summary.id}/entitlements`;
    expect(post.mock.calls).toEqual([
      [url, { type: "plan", days: 30, plan_id: "p-1", level: "intermediate" }],
      [url, { type: "plan", days: 15, plan_id: "p-2" }],
      [url, { type: "direct_access", days: 7 }],
    ]);
    expect(key.publicId).toBe("FRLAU2");
  });

  it("ajusta o revoca un acceso y devuelve el detalle", async () => {
    const patch = jest.fn().mockResolvedValue({ data: detail });
    const repo = new HttpKeysRepository({ patch } as unknown as AxiosInstance);

    await repo.updateEntitlement("e-1", { until: "2026-12-31" });
    await repo.updateEntitlement("e-1", { revoked: true });

    expect(patch.mock.calls).toEqual([
      ["/api/v1/admin/entitlements/e-1", { until: "2026-12-31" }],
      ["/api/v1/admin/entitlements/e-1", { revoked: true }],
    ]);
  });

  it("lista los planes para la cortesía", async () => {
    const get = jest.fn().mockResolvedValue({
      data: [
        {
          id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
          slug: "boxeo",
          sport: "BOX",
          name: "Boxeo",
          is_custom: false,
          key_id: null,
          published: true,
        },
        {
          id: "bf255d71-7268-4ca5-ae4b-389ff4a1370f",
          slug: "p-vmtphw",
          sport: "GEN",
          name: "Boxeo + Calistenia para laura",
          is_custom: true,
          key_id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
          published: false,
        },
      ],
    });
    const repo = new HttpKeysRepository({ get } as unknown as AxiosInstance);

    expect(await repo.plans()).toEqual([
      { id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44", name: "Boxeo", isCustom: false, keyId: null },
      {
        id: "bf255d71-7268-4ca5-ae4b-389ff4a1370f",
        name: "Boxeo + Calistenia para laura",
        isCustom: true,
        keyId: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
      },
    ]);
    expect(get).toHaveBeenCalledWith("/api/v1/admin/plans");
  });
});
