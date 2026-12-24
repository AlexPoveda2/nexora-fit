import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";

import { HttpStudentRepository } from "./http-student-repository";

// Prueba de contrato (guía front §11.2): respuesta real de `GET /me/overview` en la API local de
// develop (llave con Boxeo y Calistenia, un personalizado y el acceso directo), con los niveles
// de back #280 y #283: Boxeo Básico ofrece subir a Intermedio.
const overviewResponse = {
  student: { name: "Laura Gómez", public_id: "FRLAU2" },
  custom_plans: [
    {
      slug: "p-front-verif",
      name: "Plan de Laura",
      expires_at: "2027-06-27T00:05:50.428005Z",
      awaiting_authorization: false,
      awaiting_since: null,
      whatsapp_url: "https://wa.me/573001234567?text=Hola%20Sam",
    },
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
      level: "basic",
      level_up: { product_slug: "plan-boxeo", discount_pct: 20 },
    },
    {
      slug: "gimnasio",
      name: "Gimnasio",
      owned: false,
      expires_at: null,
      renewal: null,
      progress: null,
      unlock: { product_slug: "plan-gimnasio", price_cop: 160000 },
      level: null,
      level_up: null,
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
  pack_upgrade: { product_slug: "pack-completo", total_cop: 240000, months: 12, level: "basic" },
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
      {
        slug: "p-front-verif",
        name: "Plan de Laura",
        status: "active",
        expiresAt: "2027-06-27T00:05:50.428005Z",
        whatsappUrl: "https://wa.me/573001234567?text=Hola%20Sam",
      },
    ],
    ownedPlans: [
      {
        slug: "boxeo",
        name: "Boxeo",
        level: "basic",
        expiresAt: "2026-12-14T00:05:50.428005Z",
        renewal: null,
        progress: { completedDays: 0, totalDays: 1 },
        levelUp: { productSlug: "plan-boxeo", discountPct: 20 },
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
    packUpgrade: { productSlug: "pack-completo", totalCop: 240_000, months: 12, level: "basic" },
    directAccess: { active: true, daysLeft: 3, questionnaireCompleted: false },
  });
});

it("un plan sale una vez por nivel; lo de antes de los niveles (NIV-6) va sin nivel", async () => {
  const [boxeo] = overviewResponse.plans;
  const get = jest.fn().mockResolvedValue({
    data: {
      ...overviewResponse,
      plans: [
        { ...boxeo, level: null, level_up: null },
        {
          ...boxeo,
          level: "intermediate",
          level_up: null,
          renewal: { product_slug: "plan-boxeo", months: 3, level: "intermediate" },
        },
      ],
    },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const { ownedPlans } = await repo.overview();

  expect(ownedPlans.map((plan) => [plan.slug, plan.level, plan.levelUp])).toEqual([
    ["boxeo", null, null],
    ["boxeo", "intermediate", null],
  ]);
  expect(ownedPlans[1]?.renewal).toEqual({
    productSlug: "plan-boxeo",
    months: 3,
    level: "intermediate",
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
    data: {
      ...overviewResponse,
      plans: [{ ...boxeo, renewal: { product_slug: "plan-boxeo", months: 3 } }],
    },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const overview = await repo.overview();

  expect(overview.ownedPlans[0]?.renewal).toEqual({
    productSlug: "plan-boxeo",
    months: 3,
    level: null,
  });
});

it("falla si un plan comprado llega sin vencimiento o progreso, en vez de inventarlos", async () => {
  const [boxeo] = overviewResponse.plans;
  const get = jest.fn().mockResolvedValue({
    data: { ...overviewResponse, plans: [{ ...boxeo, progress: null }] },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  await expect(repo.overview()).rejects.toThrow("boxeo");
});

// Respuestas reales de develop (llave de verificación con Boxeo y su personalizado).
const boxeoPlanResponse = {
  plan: { slug: "boxeo", name: "Boxeo" },
  custom: false,
  expires_at: "2026-12-14T00:05:50.428005Z",
  levels: [
    {
      level: "basic",
      weeks: 4,
      days_per_week: 3,
      minutes_per_session: 50,
      outcome: "Dominas los fundamentos de boxeo.",
    },
    {
      level: "intermediate",
      weeks: 4,
      days_per_week: 4,
      minutes_per_session: 60,
      outcome: "Avanzas al siguiente nivel de boxeo.",
    },
  ],
};

const boxeoBasicResponse = {
  plan: { slug: "boxeo", name: "Boxeo" },
  level: "basic",
  weeks: [
    {
      number: 1,
      days: [
        {
          id: "e645c03f-2c21-41d1-8c51-1654d31e2b2e",
          number: 1,
          title: "Boxeo — Día 1",
          duration_min: 50,
          completed_at: null,
          blocks: [
            {
              type: "warmup",
              title: "Calentamiento",
              exercises: [
                {
                  name: "Movilidad articular general",
                  sets: null,
                  reps_or_time: "5 min",
                  rest: null,
                  notes: null,
                  videos: [],
                },
              ],
            },
            {
              type: "main",
              title: "Trabajo principal",
              exercises: [
                {
                  name: "Combinación 1-2",
                  sets: "3 rondas",
                  reps_or_time: "2 min",
                  rest: null,
                  notes: null,
                  videos: [
                    { id: "BOX-GOL-001", title: "Golpe recto", poster_url: null },
                    { id: "BOX-GOL-002", title: "Golpe cruzado", poster_url: null },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

it("plan pide GET /me/plans/{slug} y mapea los niveles", async () => {
  const get = jest.fn().mockResolvedValue({ data: boxeoPlanResponse });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const plan = await repo.plan("boxeo");

  expect(get).toHaveBeenCalledWith("/api/v1/me/plans/boxeo");
  expect(plan).toEqual({
    slug: "boxeo",
    name: "Boxeo",
    custom: false,
    expiresAt: "2026-12-14T00:05:50.428005Z",
    levels: [
      {
        level: "basic",
        weeks: 4,
        daysPerWeek: 3,
        minutesPerSession: 50,
        outcome: "Dominas los fundamentos de boxeo.",
      },
      {
        level: "intermediate",
        weeks: 4,
        daysPerWeek: 4,
        minutesPerSession: 60,
        outcome: "Avanzas al siguiente nivel de boxeo.",
      },
    ],
  });
});

it("plan descarta un nivel que el front no conoce", async () => {
  const get = jest.fn().mockResolvedValue({
    data: {
      ...boxeoPlanResponse,
      levels: [{ ...boxeoPlanResponse.levels[0]!, level: "advanced" }],
    },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  expect((await repo.plan("boxeo")).levels).toEqual([]);
});

it("level pide GET /me/plans/{slug}/levels/{level} y mapea semanas, días y ejercicios", async () => {
  const get = jest.fn().mockResolvedValue({ data: boxeoBasicResponse });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const level = await repo.level("boxeo", "basic");

  expect(get).toHaveBeenCalledWith("/api/v1/me/plans/boxeo/levels/basic");
  expect(level.plan).toEqual({ slug: "boxeo", name: "Boxeo" });
  expect(level.level).toBe("basic");
  const [day] = level.weeks[0]!.days;
  expect(day).toMatchObject({
    id: "e645c03f-2c21-41d1-8c51-1654d31e2b2e",
    number: 1,
    title: "Boxeo — Día 1",
    durationMin: 50,
    completedAt: null,
  });
  expect(day!.blocks[1]).toEqual({
    type: "main",
    title: "Trabajo principal",
    exercises: [
      {
        name: "Combinación 1-2",
        sets: "3 rondas",
        repsOrTime: "2 min",
        rest: null,
        notes: null,
        videos: [
          { id: "BOX-GOL-001", title: "Golpe recto", posterUrl: null },
          { id: "BOX-GOL-002", title: "Golpe cruzado", posterUrl: null },
        ],
      },
    ],
  });
});

it("escapa el slug en la ruta", async () => {
  const get = jest.fn().mockResolvedValue({ data: boxeoPlanResponse });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  await repo.plan("p-3h8k2q/../x");

  expect(get).toHaveBeenCalledWith("/api/v1/me/plans/p-3h8k2q%2F..%2Fx");
});

it("markDay hace PUT y unmarkDay DELETE a /me/progress/{day_id} (204 sin cuerpo)", async () => {
  const put = jest.fn().mockResolvedValue({ status: 204, data: "" });
  const del = jest.fn().mockResolvedValue({ status: 204, data: "" });
  const repo = new HttpStudentRepository({ put, delete: del } as unknown as AxiosInstance);

  await expect(repo.markDay("68f71995-3d3f-4748-b313-11a46d9f9c8e")).resolves.toBeUndefined();
  await expect(repo.unmarkDay("68f71995-3d3f-4748-b313-11a46d9f9c8e")).resolves.toBeUndefined();

  expect(put).toHaveBeenCalledWith("/api/v1/me/progress/68f71995-3d3f-4748-b313-11a46d9f9c8e");
  expect(del).toHaveBeenCalledWith("/api/v1/me/progress/68f71995-3d3f-4748-b313-11a46d9f9c8e");
});

it("techniques pide GET /me/plans/{slug}/techniques y mapea categorías y videos", async () => {
  // Respuesta real de la API local (develop) para Boxeo: sin miniatura ni duración en local.
  const response = [
    {
      category: { code: "GOL", name: "Golpes" },
      videos: [
        { id: "BOX-GOL-001", title: "Golpe recto", poster_url: null, duration_s: null },
        { id: "BOX-GOL-002", title: "Golpe cruzado", poster_url: null, duration_s: null },
      ],
    },
  ];
  const get = jest.fn().mockResolvedValue({ data: response });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const techniques = await repo.techniques("boxeo");

  expect(get).toHaveBeenCalledWith("/api/v1/me/plans/boxeo/techniques");
  expect(techniques).toEqual([
    {
      code: "GOL",
      name: "Golpes",
      videos: [
        { id: "BOX-GOL-001", title: "Golpe recto", posterUrl: null, durationS: null },
        { id: "BOX-GOL-002", title: "Golpe cruzado", posterUrl: null, durationS: null },
      ],
    },
  ]);
});

describe("cuestionario", () => {
  // Respuesta real de `PUT /me/questionnaire` en la API local de develop.
  const questionnaireResponse = {
    goal: "Bajar de peso y aprender a boxear",
    sports: ["BOX", "RUN"],
    level: "basic",
    days_available: 4,
    injuries: "Rodilla derecha",
    equipment: ["Lazo", "Rueda abdominal"],
    age: 29,
    submitted_at: "2026-12-09T02:12:41.269647Z",
    updated_at: "2026-12-09T02:12:41.269647Z",
  };
  const questionnaire = {
    goal: "Bajar de peso y aprender a boxear",
    sports: ["BOX", "RUN"],
    level: "basic",
    daysAvailable: 4,
    injuries: "Rodilla derecha",
    equipment: ["Lazo", "Rueda abdominal"],
    age: 29,
    submittedAt: "2026-12-09T02:12:41.269647Z",
    updatedAt: "2026-12-09T02:12:41.269647Z",
  };

  it("getQuestionnaire pide GET /me/questionnaire y lo mapea", async () => {
    const get = jest.fn().mockResolvedValue({ data: questionnaireResponse });
    const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

    await expect(repo.getQuestionnaire()).resolves.toEqual(questionnaire);
    expect(get).toHaveBeenCalledWith("/api/v1/me/questionnaire");
  });

  it("getQuestionnaire devuelve null con el 404 (todavía no lo envió) y deja pasar lo demás", async () => {
    const get = jest
      .fn()
      .mockRejectedValueOnce(new AppError("NOT_FOUND", 404))
      .mockRejectedValueOnce(new AppError("NETWORK_ERROR", 0));
    const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

    await expect(repo.getQuestionnaire()).resolves.toBeNull();
    await expect(repo.getQuestionnaire()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("saveQuestionnaire hace PUT con el cuerpo en snake_case", async () => {
    const put = jest.fn().mockResolvedValue({ data: questionnaireResponse });
    const repo = new HttpStudentRepository({ put } as unknown as AxiosInstance);

    const saved = await repo.saveQuestionnaire({
      goal: "Bajar de peso y aprender a boxear",
      sports: ["BOX", "RUN"],
      level: "basic",
      daysAvailable: 4,
      injuries: "Rodilla derecha",
      equipment: ["Lazo", "Rueda abdominal"],
      age: 29,
    });

    expect(put).toHaveBeenCalledWith("/api/v1/me/questionnaire", {
      goal: "Bajar de peso y aprender a boxear",
      sports: ["BOX", "RUN"],
      level: "basic",
      days_available: 4,
      injuries: "Rodilla derecha",
      equipment: ["Lazo", "Rueda abdominal"],
      age: 29,
    });
    expect(saved).toEqual(questionnaire);
  });
});

describe("acceso directo", () => {
  // Respuesta real de `GET /me/direct-access` en la API local de develop (con SAM_WHATSAPP).
  const directAccessResponse = {
    active: true,
    expires_at: "2026-12-11T14:12:41.085555Z",
    days_left: 3,
    whatsapp_url:
      "https://wa.me/573001234567?text=Hola%20Sam%2C%20tengo%20acceso%20directo.%20Mi%20ID%20es%20FRLAU2",
    questionnaire_completed: true,
  };

  it("directAccess pide GET /me/direct-access y deja el enlace tal cual llega", async () => {
    const get = jest.fn().mockResolvedValue({ data: directAccessResponse });
    const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

    await expect(repo.directAccess()).resolves.toEqual({
      active: true,
      expiresAt: "2026-12-11T14:12:41.085555Z",
      daysLeft: 3,
      whatsappUrl: directAccessResponse.whatsapp_url,
      questionnaireCompleted: true,
    });
    expect(get).toHaveBeenCalledWith("/api/v1/me/direct-access");
  });

  it.each([
    null,
    "",
    "javascript:alert(1)",
    "http://wa.me/57300",
    "https://phish.example/wa.me",
    "no es una url",
  ])("sin un enlace https a WhatsApp (%p) no hay enlace", async (whatsappUrl) => {
    const get = jest
      .fn()
      .mockResolvedValue({ data: { ...directAccessResponse, whatsapp_url: whatsappUrl } });
    const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

    expect((await repo.directAccess()).whatsappUrl).toBeNull();
  });
});

it("overview: un plan personalizado pagado y sin autorizar queda «esperando» (PER-5)", async () => {
  const get = jest.fn().mockResolvedValue({
    data: {
      ...overviewResponse,
      custom_plans: [
        {
          slug: "p-front-verif",
          name: "Plan de Laura",
          expires_at: null,
          awaiting_authorization: true,
          awaiting_since: "2026-12-10T15:00:00Z",
          whatsapp_url: "javascript:alert(1)",
        },
      ],
    },
  });
  const repo = new HttpStudentRepository({ get } as unknown as AxiosInstance);

  const overview = await repo.overview();

  // Un enlace que no es de WhatsApp no llega al botón.
  expect(overview.customPlans).toEqual([
    {
      slug: "p-front-verif",
      name: "Plan de Laura",
      status: "awaiting",
      awaitingSince: "2026-12-10T15:00:00Z",
      whatsappUrl: null,
    },
  ]);
});
