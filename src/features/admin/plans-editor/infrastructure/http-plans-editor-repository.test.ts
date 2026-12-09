import type { AxiosInstance } from "axios";

import { HttpPlansEditorRepository } from "./http-plans-editor-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop.
const DAY_ID = "e645c03f-2c21-41d1-8c51-1654d31e2b2e";
const treeResponse = {
  id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
  slug: "boxeo",
  sport: "BOX",
  name: "Boxeo",
  is_custom: false,
  key_id: null,
  published: true,
  description: "Guardia, golpes y defensas desde cero, más combinaciones para progresar.",
  tagline: "Guardia, golpes y defensas desde cero.",
  audience: ["Nunca has boxeado", "Quieres mejorar tu cardio"],
  equipment: ["Guantes", "Vendas"],
  image_key: null,
  image_url: "",
  sample_video_id: "BOX-GOL-001",
  sample_day_id: DAY_ID,
  extra_video_ids: [],
  levels: [
    {
      id: "9ff04a82-36c2-43d2-8294-be75c9f1aa1d",
      name: "intermediate",
      order: 2,
      weeks_count: 4,
      days_per_week: 4,
      minutes_per_session: 60,
      outcome: "Avanzas al siguiente nivel de boxeo.",
      weeks: [],
    },
    {
      id: "f61df75d-e63d-4c0a-af2e-bac1a5cc06cf",
      name: "basic",
      order: 1,
      weeks_count: 4,
      days_per_week: 3,
      minutes_per_session: 50,
      outcome: "Dominas los fundamentos de boxeo.",
      weeks: [
        {
          id: "39c9c1f9-bc6a-4e11-9290-26f9f8281469",
          number: 1,
          days: [
            {
              id: DAY_ID,
              number: 1,
              title: "Boxeo — Día 1",
              duration_min: 50,
              blocks: [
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
                      video_ids: ["BOX-GOL-001", "BOX-GOL-002"],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  videos: [
    { id: "BOX-GOL-001", title: "Golpe recto", status: "ready", sport: "BOX", category: "GOL" },
  ],
};

function fakeHttp() {
  const respond = jest.fn().mockResolvedValue({ data: treeResponse });
  const http = { get: respond, post: respond, patch: respond, put: respond, delete: respond };
  return { respond, repo: new HttpPlansEditorRepository(http as unknown as AxiosInstance) };
}

describe("HttpPlansEditorRepository", () => {
  it("lista los planes en camelCase", async () => {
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
      ],
    });
    const repo = new HttpPlansEditorRepository({ get } as unknown as AxiosInstance);

    await expect(repo.list()).resolves.toEqual([
      {
        id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
        slug: "boxeo",
        sport: "BOX",
        name: "Boxeo",
        isCustom: false,
        published: true,
      },
    ]);
    expect(get).toHaveBeenCalledWith("/api/v1/admin/plans");
  });

  it("mapea el árbol completo y ordena los niveles por `order`", async () => {
    const { respond, repo } = fakeHttp();

    const plan = await repo.get("03a46d0f-99ff-4260-ba29-ad7a3f68af44");

    expect(respond).toHaveBeenCalledWith(
      "/api/v1/admin/plans/03a46d0f-99ff-4260-ba29-ad7a3f68af44",
    );
    expect(plan.levels.map((level) => level.name)).toEqual(["basic", "intermediate"]);
    expect(plan.sampleDayId).toBe(DAY_ID);
    expect(plan.levels[0]).toMatchObject({
      weeksCount: 4,
      daysPerWeek: 3,
      minutesPerSession: 50,
      outcome: "Dominas los fundamentos de boxeo.",
    });
    expect(plan.levels[0]!.weeks[0]!.days[0]).toEqual({
      id: DAY_ID,
      number: 1,
      title: "Boxeo — Día 1",
      durationMin: 50,
      blocks: [
        {
          type: "main",
          title: "Trabajo principal",
          exercises: [
            {
              name: "Combinación 1-2",
              sets: "3 rondas",
              repsOrTime: "2 min",
              rest: null,
              notes: null,
              videoIds: ["BOX-GOL-001", "BOX-GOL-002"],
            },
          ],
        },
      ],
    });
    expect(plan.videos).toEqual([
      { id: "BOX-GOL-001", title: "Golpe recto", status: "ready", sport: "BOX", category: "GOL" },
    ]);
  });

  it("agrega una semana vacía sin body y una copia con copy_from", async () => {
    const { respond, repo } = fakeHttp();

    await repo.addWeek("level-1");
    await repo.addWeek("level-1", "week-9");

    expect(respond).toHaveBeenNthCalledWith(1, "/api/v1/admin/levels/level-1/weeks", undefined);
    expect(respond).toHaveBeenNthCalledWith(2, "/api/v1/admin/levels/level-1/weeks", {
      copy_from: "week-9",
    });
  });

  it("agrega un día vacío o copiado", async () => {
    const { respond, repo } = fakeHttp();

    await repo.addDay("week-1");
    await repo.addDay("week-1", DAY_ID);

    expect(respond).toHaveBeenNthCalledWith(1, "/api/v1/admin/weeks/week-1/days", undefined);
    expect(respond).toHaveBeenNthCalledWith(2, "/api/v1/admin/weeks/week-1/days", {
      copy_from: DAY_ID,
    });
  });

  it("cambia solo lo que viene del día", async () => {
    const { respond, repo } = fakeHttp();

    await repo.updateDay(DAY_ID, { number: 2 });
    await repo.updateDay(DAY_ID, { title: "Guardia", durationMin: 45 });

    expect(respond).toHaveBeenNthCalledWith(1, `/api/v1/admin/days/${DAY_ID}`, { number: 2 });
    expect(respond).toHaveBeenNthCalledWith(2, `/api/v1/admin/days/${DAY_ID}`, {
      title: "Guardia",
      duration_min: 45,
    });
  });

  it("guarda el día completo con un PUT en snake_case y devuelve el árbol", async () => {
    const { respond, repo } = fakeHttp();

    const tree = await repo.saveDayContent(DAY_ID, {
      title: "Guardia",
      durationMin: 45,
      blocks: [
        {
          type: "warmup",
          title: null,
          exercises: [
            {
              name: "Sombra",
              sets: "3 rondas",
              repsOrTime: "2 min",
              rest: null,
              notes: "Suelto",
              videoIds: ["BOX-GOL-001"],
            },
          ],
        },
      ],
    });

    expect(respond).toHaveBeenCalledWith(`/api/v1/admin/days/${DAY_ID}/content`, {
      title: "Guardia",
      duration_min: 45,
      blocks: [
        {
          type: "warmup",
          title: null,
          exercises: [
            {
              name: "Sombra",
              sets: "3 rondas",
              reps_or_time: "2 min",
              rest: null,
              notes: "Suelto",
              video_ids: ["BOX-GOL-001"],
            },
          ],
        },
      ],
    });
    expect(tree.slug).toBe("boxeo");
  });

  it("borra semanas y días y devuelve el árbol", async () => {
    const { respond, repo } = fakeHttp();

    const afterWeek = await repo.removeWeek("week-1");
    await repo.removeDay(DAY_ID);

    expect(respond).toHaveBeenNthCalledWith(1, "/api/v1/admin/weeks/week-1");
    expect(respond).toHaveBeenNthCalledWith(2, `/api/v1/admin/days/${DAY_ID}`);
    expect(afterWeek.slug).toBe("boxeo");
  });

  it("un tipo de bloque desconocido queda como «other»", async () => {
    const odd = JSON.parse(JSON.stringify(treeResponse)) as typeof treeResponse;
    odd.levels[1]!.weeks[0]!.days[0]!.blocks[0]!.type = "stretch";
    const get = jest.fn().mockResolvedValue({ data: odd });
    const repo = new HttpPlansEditorRepository({ get } as unknown as AxiosInstance);

    const plan = await repo.get("x");

    expect(plan.levels[0]!.weeks[0]!.days[0]!.blocks[0]!.type).toBe("other");
  });
});

it("busca videos con q y deporte solo si vienen, en una página de 50", async () => {
  const get = jest.fn().mockResolvedValue({
    data: {
      items: [
        {
          id: "BOX-GOL-001",
          title: "Golpe recto",
          sport: "BOX",
          category: "GOL",
          suggested_level: null,
          status: "ready",
          upload_status: null,
          duration_s: null,
        },
      ],
      total: 1,
      page: 1,
      page_size: 50,
    },
  });
  const repo = new HttpPlansEditorRepository({ get } as unknown as AxiosInstance);

  const results = await repo.searchVideos({ q: "golpe", sport: "BOX" });
  await repo.searchVideos({ q: "", sport: null });

  expect(get).toHaveBeenNthCalledWith(1, "/api/v1/admin/videos", {
    params: { page: 1, page_size: 50, q: "golpe", sport: "BOX" },
  });
  expect(get).toHaveBeenNthCalledWith(2, "/api/v1/admin/videos", {
    params: { page: 1, page_size: 50 },
  });
  expect(results).toEqual({
    items: [
      { id: "BOX-GOL-001", title: "Golpe recto", sport: "BOX", category: "GOL", status: "ready" },
    ],
    total: 1,
  });
});

it("lista los deportes con código y nombre", async () => {
  const get = jest.fn().mockResolvedValue({
    data: [{ code: "BOX", name: "Boxeo", categories: [{ id: "c1", code: "GOL", name: "Golpes" }] }],
  });
  const repo = new HttpPlansEditorRepository({ get } as unknown as AxiosInstance);

  await expect(repo.sports()).resolves.toEqual([{ code: "BOX", name: "Boxeo" }]);
  expect(get).toHaveBeenCalledWith("/api/v1/admin/sports");
});

describe("datos públicos", () => {
  it("PATCH del plan solo con lo que viene, en snake_case; null quita", async () => {
    const { respond, repo } = fakeHttp();

    const tree = await repo.updatePlan("plan-1", {
      tagline: "Frase",
      audience: ["Nunca has boxeado"],
      published: true,
      imageKey: null,
      sampleVideoId: "BOX-GOL-001",
      sampleDayId: null,
    });

    expect(respond).toHaveBeenCalledWith("/api/v1/admin/plans/plan-1", {
      tagline: "Frase",
      audience: ["Nunca has boxeado"],
      published: true,
      image_key: null,
      sample_video_id: "BOX-GOL-001",
      sample_day_id: null,
    });
    expect(tree.slug).toBe("boxeo");
  });

  it("PATCH del nivel con los números en snake_case", async () => {
    const { respond, repo } = fakeHttp();

    await repo.updateLevel("nivel-1", { weeksCount: 6, minutesPerSession: 0, outcome: "" });

    expect(respond).toHaveBeenCalledWith("/api/v1/admin/levels/nivel-1", {
      weeks_count: 6,
      minutes_per_session: 0,
      outcome: "",
    });
  });

  it("PUT de la biblioteca extra con la lista completa", async () => {
    const { respond, repo } = fakeHttp();

    await repo.setExtraVideos("plan-1", ["BOX-GUA-001"]);

    expect(respond).toHaveBeenCalledWith("/api/v1/admin/plans/plan-1/extra-videos", {
      video_ids: ["BOX-GUA-001"],
    });
  });
});

it("ordena semanas y días por número aunque lleguen desordenados", async () => {
  const messy = JSON.parse(JSON.stringify(treeResponse)) as typeof treeResponse;
  const week = messy.levels[1]!.weeks[0]!;
  const day2 = { ...week.days[0]!, id: "dia-2", number: 2 };
  week.days = [day2, week.days[0]!];
  messy.levels[1]!.weeks = [{ ...week, id: "semana-2", number: 2, days: [] }, week];
  const get = jest.fn().mockResolvedValue({ data: messy });
  const repo = new HttpPlansEditorRepository({ get } as unknown as AxiosInstance);

  const plan = await repo.get("x");

  expect(plan.levels[0]!.weeks.map((w) => w.number)).toEqual([1, 2]);
  expect(plan.levels[0]!.weeks[0]!.days.map((d) => d.number)).toEqual([1, 2]);
});

it("lee la rutina pegada con POST /admin/routines/parse y la mapea a camelCase", async () => {
  // Respuesta real de la API de develop con la plantilla de planeación §7.5 (recortada).
  const post = jest.fn().mockResolvedValue({
    data: {
      plan_name: "Boxeo",
      level: "basic",
      days: [
        {
          week: 1,
          number: 1,
          title: "Lunes",
          duration_min: null,
          blocks: [
            {
              type: "warmup",
              title: "Calentamiento (10 min)",
              exercises: [
                {
                  name: "Saltar lazo",
                  sets: "3 rondas",
                  reps_or_time: "1 min",
                  rest: "30 s",
                  notes: null,
                  video_ids: ["GEN-MOV-001"],
                },
              ],
            },
          ],
        },
      ],
      unrecognized: [{ line: 18, text: "Plan (Boxeo)" }],
      video_ids: ["GEN-MOV-001"],
      unknown_video_ids: ["GEN-MOV-001"],
    },
  });
  const repo = new HttpPlansEditorRepository({ post } as unknown as AxiosInstance);

  const preview = await repo.parseRoutine("SEMANA 1 · DÍA 1 (Lunes)");

  expect(post).toHaveBeenCalledWith("/api/v1/admin/routines/parse", {
    text: "SEMANA 1 · DÍA 1 (Lunes)",
  });
  expect(preview).toEqual({
    planName: "Boxeo",
    level: "basic",
    days: [
      {
        week: 1,
        number: 1,
        title: "Lunes",
        durationMin: null,
        blocks: [
          {
            type: "warmup",
            title: "Calentamiento (10 min)",
            exercises: [
              {
                name: "Saltar lazo",
                sets: "3 rondas",
                repsOrTime: "1 min",
                rest: "30 s",
                notes: null,
                videoIds: ["GEN-MOV-001"],
              },
            ],
          },
        ],
      },
    ],
    unrecognized: [{ line: 18, text: "Plan (Boxeo)" }],
    videoIds: ["GEN-MOV-001"],
    unknownVideoIds: ["GEN-MOV-001"],
  });
});
