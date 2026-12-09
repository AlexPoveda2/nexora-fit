import type { AxiosInstance } from "axios";

import { HttpStudentRepository } from "./http-student-repository";

// Prueba de contrato (guía front §11.2): respuesta real de `GET /me/overview` en la API local de
// develop (llave con Boxeo y Calistenia, un personalizado y el acceso directo).
const overviewResponse = {
  student: { name: "Laura Gómez", public_id: "FRLAU2" },
  custom_plans: [
    { slug: "p-front-verif", name: "Plan de Laura", expires_at: "2027-06-27T00:05:50.428005Z" },
  ],
  plans: [
    {
      slug: "boxeo",
      name: "Boxeo",
      owned: true,
      expires_at: "2026-12-14T00:05:50.428005Z",
      renewal: null,
      progress: { completed_days: 0, total_days: 1 },
      unlock: null,
    },
    {
      slug: "gimnasio",
      name: "Gimnasio",
      owned: false,
      expires_at: null,
      renewal: null,
      progress: null,
      unlock: { product_slug: "plan-gimnasio", price_cop: 160000 },
    },
    {
      slug: "running",
      name: "Running",
      owned: false,
      expires_at: null,
      renewal: null,
      progress: null,
      unlock: null,
    },
  ],
  pack_upgrade: { product_slug: "pack-completo", total_cop: 240000 },
  direct_access: { active: true, days_left: 3, questionnaire_completed: false },
};

it("overview pide GET /me/overview y separa los planes comprados de los bloqueados", async () => {
  const get = jest.fn().mockResolvedValue({ data: overviewResponse });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const overview = await repo.overview();

  expect(get).toHaveBeenCalledWith("/api/v1/me/overview");
  expect(overview).toEqual({
    student: { name: "Laura Gómez", publicId: "FRLAU2" },
    customPlans: [
      { slug: "p-front-verif", name: "Plan de Laura", expiresAt: "2027-06-27T00:05:50.428005Z" },
    ],
    ownedPlans: [
      {
        slug: "boxeo",
        name: "Boxeo",
        expiresAt: "2026-12-14T00:05:50.428005Z",
        renewal: null,
        progress: { completedDays: 0, totalDays: 1 },
      },
    ],
    lockedPlans: [
      {
        slug: "gimnasio",
        name: "Gimnasio",
        unlock: { productSlug: "plan-gimnasio", priceCop: 160_000 },
      },
      { slug: "running", name: "Running", unlock: null },
    ],
    packUpgrade: { productSlug: "pack-completo", totalCop: 240_000 },
    directAccess: { active: true, daysLeft: 3, questionnaireCompleted: false },
  });
});

it("sin pack ni acceso directo, los deja en null", async () => {
  const get = jest.fn().mockResolvedValue({
    data: { ...overviewResponse, pack_upgrade: null, direct_access: null },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const overview = await repo.overview();

  expect(overview.packUpgrade).toBeNull();
  expect(overview.directAccess).toBeNull();
});

it("mapea la renovación cuando llega", async () => {
  const [boxeo] = overviewResponse.plans;
  const get = jest.fn().mockResolvedValue({
    data: { ...overviewResponse, plans: [{ ...boxeo, renewal: { product_slug: "plan-boxeo" } }] },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const overview = await repo.overview();

  expect(overview.ownedPlans[0]?.renewal).toEqual({ productSlug: "plan-boxeo" });
});

it("falla si un plan comprado llega sin vencimiento o progreso, en vez de inventarlos", async () => {
  const [boxeo] = overviewResponse.plans;
  const get = jest.fn().mockResolvedValue({
    data: { ...overviewResponse, plans: [{ ...boxeo, progress: null }] },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  await expect(repo.overview()).rejects.toThrow("boxeo");
});
