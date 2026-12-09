import type { AxiosInstance } from "axios";

import { HttpDirectAccessRepository } from "./http-direct-access-repository";

// Prueba de contrato (guía front §11.2): respuesta real de la API local de develop.
const pageResponse = {
  items: [
    {
      key_id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
      public_id: "FRLAU2",
      name: "Laura Gómez",
      email: "laura.front@correo.com",
      whatsapp: null,
      active: true,
      expires_at: "2026-12-11T14:22:19.823994Z",
      days_left: 3,
      questionnaire: {
        goal: "Bajar de peso y aprender a boxear",
        sports: ["BOX", "RUN"],
        level: "basic",
        days_available: 4,
        injuries: "Rodilla derecha",
        equipment: ["Lazo"],
        age: 29,
        submitted_at: "2026-12-09T02:22:19.944759Z",
        updated_at: "2026-12-09T02:22:19.944759Z",
      },
    },
    {
      key_id: "6316f202-8717-41b5-b444-2ee015376fbe",
      public_id: "FRPED3",
      name: "Pedro Ruiz",
      email: "pedro.front@correo.com",
      whatsapp: "+573001112233",
      active: false,
      expires_at: "2026-11-29T02:22:19.823994Z",
      days_left: 0,
      questionnaire: null,
    },
  ],
  total: 2,
  page: 1,
  page_size: 20,
};

function setup() {
  const get = jest.fn().mockResolvedValue({ data: pageResponse });
  return { get, repo: new HttpDirectAccessRepository({ get } as unknown as AxiosInstance) };
}

describe("HttpDirectAccessRepository", () => {
  it("pide la página sin filtros vacíos y mapea a camelCase", async () => {
    const { get, repo } = setup();

    const page = await repo.list({ q: "", active: "all", page: 1 }, 20);

    expect(get).toHaveBeenCalledWith("/api/v1/admin/direct-access", {
      params: { page: 1, page_size: 20 },
    });
    expect(page.total).toBe(2);
    expect(page.pageSize).toBe(20);
    expect(page.items[0]).toEqual({
      keyId: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
      publicId: "FRLAU2",
      name: "Laura Gómez",
      email: "laura.front@correo.com",
      whatsapp: null,
      active: true,
      expiresAt: "2026-12-11T14:22:19.823994Z",
      daysLeft: 3,
      questionnaire: {
        goal: "Bajar de peso y aprender a boxear",
        sports: ["BOX", "RUN"],
        level: "basic",
        daysAvailable: 4,
        injuries: "Rodilla derecha",
        equipment: ["Lazo"],
        age: 29,
        submittedAt: "2026-12-09T02:22:19.944759Z",
        updatedAt: "2026-12-09T02:22:19.944759Z",
      },
    });
    expect(page.items[1]).toMatchObject({ active: false, questionnaire: null });
  });

  it("manda la búsqueda y el filtro de acceso como los espera la API", async () => {
    const { get, repo } = setup();

    await repo.list({ q: "FRLAU2", active: "expired", page: 2 }, 20);

    expect(get).toHaveBeenCalledWith("/api/v1/admin/direct-access", {
      params: { q: "FRLAU2", active: false, page: 2, page_size: 20 },
    });
  });
});
