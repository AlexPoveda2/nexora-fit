import {
  type BlockType,
  blockTitle,
  dayCompletedAt,
  dayLabel,
  defaultLevel,
  exerciseDetails,
  firstOpenWeek,
  isLevelName,
  weekProgress,
  weekProgressLabel,
  withDayCompletedAt,
  type Day,
  type MyPlan,
  type PlanLevel,
  type Week,
} from "./plan";

function day(number: number, completedAt: string | null = null): Day {
  return {
    id: `d${number}`,
    number,
    title: `Día ${number}`,
    durationMin: 50,
    completedAt,
    blocks: [],
  };
}

describe("niveles", () => {
  it("reconoce solo los tres niveles del contrato", () => {
    expect(isLevelName("basic")).toBe(true);
    expect(isLevelName("custom")).toBe(true);
    expect(isLevelName("advanced")).toBe(false);
  });

  it("abre el primer nivel que trae la API", () => {
    const plan: MyPlan = {
      slug: "boxeo",
      name: "Boxeo",
      custom: false,
      expiresAt: "2027-10-23T05:00:00Z",
      levels: [
        { level: "basic", weeks: 4, daysPerWeek: 3, minutesPerSession: 50, outcome: "" },
        { level: "intermediate", weeks: 4, daysPerWeek: 4, minutesPerSession: 60, outcome: "" },
      ],
    };
    expect(defaultLevel(plan)).toBe("basic");
    expect(defaultLevel({ ...plan, levels: [] })).toBeNull();
  });
});

describe("rutina", () => {
  it("usa el título del bloque o, si no hay, el nombre del tipo", () => {
    expect(blockTitle({ type: "main", title: "Combinaciones" })).toBe("Combinaciones");
    expect(blockTitle({ type: "warmup", title: null })).toBe("Calentamiento");
    expect(blockTitle({ type: "cooldown", title: "  " })).toBe("Vuelta a la calma");
    // Un tipo nuevo del back antes de regenerar el esquema no deja el encabezado vacío.
    expect(blockTitle({ type: "intervals" as BlockType, title: null })).toBe(
      blockTitle({ type: "other", title: null }),
    );
  });

  it("une series, tiempo y descanso con punto medio, solo lo que hay", () => {
    expect(exerciseDetails({ sets: "4 rondas", repsOrTime: "3 min", rest: "1 min" })).toBe(
      "4 rondas · 3 min · Descanso 1 min",
    );
    expect(exerciseDetails({ sets: null, repsOrTime: "5 min", rest: null })).toBe("5 min");
    expect(exerciseDetails({ sets: " 4 rondas ", repsOrTime: null, rest: "  " })).toBe("4 rondas");
    expect(exerciseDetails({ sets: null, repsOrTime: null, rest: null })).toBe("");
  });

  it("nombra el día con su número y título", () => {
    expect(dayLabel({ number: 1, title: "Guardia y recto" })).toBe("Día 1 · Guardia y recto");
    expect(dayLabel({ number: 3, title: "Día 3" })).toBe("Día 3");
    expect(dayLabel({ number: 3, title: "  " })).toBe("Día 3");
  });
});

describe("semanas", () => {
  const weeks: Week[] = [
    { number: 1, days: [day(1, "2026-12-01T10:00:00Z"), day(2, "2026-12-02T10:00:00Z")] },
    { number: 2, days: [day(1, "2026-12-08T10:00:00Z"), day(2), day(3)] },
    { number: 3, days: [day(1)] },
  ];

  it("cuenta los días completados de la semana", () => {
    expect(weekProgress(weeks[1]!)).toEqual({ completed: 1, total: 3 });
    expect(weekProgressLabel({ completed: 1, total: 3 })).toBe("1 de 3 días");
    expect(weekProgressLabel({ completed: 0, total: 1 })).toBe("0 de 1 día");
  });

  it("abre la primera semana con días sin completar", () => {
    expect(firstOpenWeek(weeks)).toBe(2);
  });

  it("con todo completo abre la última; sin semanas, ninguna", () => {
    expect(firstOpenWeek([weeks[0]!])).toBe(1);
    expect(firstOpenWeek([])).toBeNull();
  });
});

describe("marcar un día en el nivel", () => {
  const level: PlanLevel = {
    plan: { slug: "boxeo", name: "Boxeo" },
    level: "basic",
    weeks: [
      { number: 1, days: [{ ...day(1), id: "a" }] },
      { number: 2, days: [{ ...day(1, "2026-12-01T00:00:00Z"), id: "b" }] },
    ],
  };

  it("lee el completedAt de un día y undefined si no está", () => {
    expect(dayCompletedAt(level, "a")).toBeNull();
    expect(dayCompletedAt(level, "b")).toBe("2026-12-01T00:00:00Z");
    expect(dayCompletedAt(level, "x")).toBeUndefined();
  });

  it("cambia solo ese día y no muta el original", () => {
    const next = withDayCompletedAt(level, "a", "2026-12-08T00:00:00Z");

    expect(dayCompletedAt(next, "a")).toBe("2026-12-08T00:00:00Z");
    expect(dayCompletedAt(level, "a")).toBeNull();
    expect(next.weeks[1]).toBe(level.weeks[1]);
    expect(dayCompletedAt(withDayCompletedAt(next, "b", null), "b")).toBeNull();
  });
});
