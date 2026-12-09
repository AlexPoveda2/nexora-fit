import type { AxiosInstance } from "axios";

import { HttpCustomPlansRepository, STUDENT_SEARCH_LIMIT } from "./http-custom-plans-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop.
const searchResponse = {
  items: [
    {
      id: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
      public_id: "QAVHNX",
      name: "Sofía Crédito",
      email: "sofia.credito@correo.com",
      whatsapp: "+573001112233",
      created_at: "2026-12-09T02:29:26.840817Z",
      active: true,
      expires_at: "2027-01-08T02:29:26.839725Z",
    },
  ],
  total: 1,
  page: 1,
  page_size: 8,
  by_code: false,
};

const planResponse = {
  id: "9ac10434-a4c0-4cce-a771-06223e21af02",
  plan_slug: "p-nxhw69",
  name: "Boxeo + Running para Sofía",
  sport: "GEN",
  published: false,
  access_days: 365,
  student: {
    key_id: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
    public_id: "QAVHNX",
    name: "Sofía Crédito",
    email: "sofia.credito@correo.com",
  },
  order_reference: "NXF-Y4XABD",
  payment_status: "pending",
  price_cop: 400000,
  credit_cop: 80000,
  total_cop: 320000,
  payment_link_url: "https://checkout.wompi.co/l/mockb7e1272f",
  payment_link_expires_at: "2026-12-12T02:29:30Z",
  created_at: "2026-12-09T02:29:30.206626Z",
};

function fakeHttp(post: jest.Mock, get: jest.Mock = jest.fn()) {
  return {
    post,
    get,
    repo: new HttpCustomPlansRepository({ post, get } as unknown as AxiosInstance),
  };
}

describe("HttpCustomPlansRepository", () => {
  it("busca alumnos en el cuerpo (nunca en la URL) y mapea a camelCase", async () => {
    const { post, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: searchResponse }));

    const students = await repo.searchStudents("sofia");

    expect(post).toHaveBeenCalledWith("/api/v1/admin/keys/search", {
      q: "sofia",
      page: 1,
      page_size: STUDENT_SEARCH_LIMIT,
    });
    expect(students).toEqual({
      items: [
        {
          keyId: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
          publicId: "QAVHNX",
          name: "Sofía Crédito",
          email: "sofia.credito@correo.com",
          active: true,
        },
      ],
      total: 1,
    });
  });

  it("crea el plan solo con los 3 campos y mapea el desglose de la API", async () => {
    const { post, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: planResponse }));

    const plan = await repo.create({
      keyId: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
      name: "Boxeo + Running para Sofía",
      priceCop: 400_000,
    });

    expect(post).toHaveBeenCalledWith("/api/v1/admin/custom-plans", {
      key_id: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
      name: "Boxeo + Running para Sofía",
      price_cop: 400_000,
    });
    expect(plan).toEqual({
      id: "9ac10434-a4c0-4cce-a771-06223e21af02",
      planSlug: "p-nxhw69",
      name: "Boxeo + Running para Sofía",
      published: false,
      accessDays: 365,
      student: {
        keyId: "b2b341d9-4e09-4a84-9e81-3753fe9370b5",
        publicId: "QAVHNX",
        name: "Sofía Crédito",
        email: "sofia.credito@correo.com",
      },
      orderReference: "NXF-Y4XABD",
      paymentStatus: "pending",
      priceCop: 400_000,
      creditCop: 80_000,
      totalCop: 320_000,
      paymentLinkUrl: "https://checkout.wompi.co/l/mockb7e1272f",
      paymentLinkExpiresAt: "2026-12-12T02:29:30Z",
      createdAt: "2026-12-09T02:29:30.206626Z",
    });
  });

  it("no inventa un estado de pago que no conoce y acepta un alumno borrado", async () => {
    const { repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: { ...planResponse, payment_status: "in_review", student: null },
      }),
    );

    const plan = await repo.create({ keyId: "x", name: "Plan", priceCop: 400_000 });

    expect(plan.paymentStatus).toBeNull();
    expect(plan.student).toBeNull();
  });

  it("lista y pide un plan con el mismo mapeo", async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce({ data: [planResponse] })
      .mockResolvedValueOnce({ data: planResponse });
    const { repo } = fakeHttp(jest.fn(), get);

    const [listed] = await repo.list();
    const one = await repo.get(planResponse.id);

    expect(get).toHaveBeenNthCalledWith(1, "/api/v1/admin/custom-plans");
    expect(get).toHaveBeenNthCalledWith(2, `/api/v1/admin/custom-plans/${planResponse.id}`);
    expect(listed).toEqual(one);
    expect(one.totalCop).toBe(320_000);
  });

  it("pide otro link sin cuerpo (72 h por defecto)", async () => {
    const { post, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: planResponse }));

    const plan = await repo.renewLink(planResponse.id);

    expect(post).toHaveBeenCalledWith(`/api/v1/admin/custom-plans/${planResponse.id}/payment-link`);
    expect(plan.paymentLinkUrl).toBe("https://checkout.wompi.co/l/mockb7e1272f");
  });
});
