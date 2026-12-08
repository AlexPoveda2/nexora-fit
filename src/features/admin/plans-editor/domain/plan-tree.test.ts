import {
  canAddDay,
  canAddWeek,
  daySummary,
  findDay,
  levelSummary,
  MAX_DAYS_PER_WEEK,
  MAX_WEEKS_PER_LEVEL,
  weekSummary,
  type Day,
  type Level,
  type PlanTree,
  type Week,
} from "./plan-tree";

const day = (overrides: Partial<Day> = {}): Day => ({
  id: "d1",
  number: 1,
  title: "Día 1",
  durationMin: 50,
  blocks: [],
  ...overrides,
});
const week = (days: Day[], id = "w1"): Week => ({ id, number: 1, days });
const level = (weeks: Week[]): Level => ({
  id: "l1",
  name: "basic",
  order: 1,
  weeksCount: 4,
  daysPerWeek: 3,
  minutesPerSession: 50,
  outcome: "",
  weeks,
});
const plan = (levels: Level[]) => ({ levels }) as PlanTree;

describe("daySummary", () => {
  it("cuenta bloques y ejercicios", () => {
    const exercise = {
      name: "Recto",
      sets: null,
      repsOrTime: null,
      rest: null,
      notes: null,
      videoIds: [],
    };
    const full = day({
      blocks: [
        { type: "warmup", title: null, exercises: [exercise] },
        { type: "main", title: null, exercises: [exercise, exercise] },
      ],
    });
    expect(daySummary(full)).toBe("2 bloques · 3 ejercicios · 50 min");
  });

  it("usa el singular", () => {
    const one = day({
      durationMin: 30,
      blocks: [
        {
          type: "main",
          title: null,
          exercises: [
            { name: "Recto", sets: null, repsOrTime: null, rest: null, notes: null, videoIds: [] },
          ],
        },
      ],
    });
    expect(daySummary(one)).toBe("1 bloque · 1 ejercicio · 30 min");
  });

  it("un día sin bloques lo dice", () => {
    expect(daySummary(day())).toBe("Sin bloques · 50 min");
  });
});

it("resume la semana y el nivel", () => {
  expect(weekSummary(week([]))).toBe("Sin días");
  expect(weekSummary(week([day()]))).toBe("1 día");
  expect(weekSummary(week([day(), day({ id: "d2" })]))).toBe("2 días");
  expect(levelSummary(level([]))).toBe("4 semanas · 3 días · 50 min");
});

it("respeta los topes de semanas y días de la API", () => {
  const fullWeek = week(Array.from({ length: MAX_DAYS_PER_WEEK }, (_, i) => day({ id: `d${i}` })));
  expect(canAddDay(fullWeek)).toBe(false);
  expect(canAddDay(week([day()]))).toBe(true);

  const weeks = Array.from({ length: MAX_WEEKS_PER_LEVEL }, (_, i) => week([], `w${i}`));
  expect(canAddWeek(level(weeks))).toBe(false);
  expect(canAddWeek(level(weeks.slice(1)))).toBe(true);
});

it("encuentra un día con su semana y su nivel", () => {
  const target = day({ id: "d2" });
  const tree = plan([level([week([day()], "w1"), week([target], "w2")])]);

  expect(findDay(tree, "d2")).toEqual({
    level: tree.levels[0],
    week: tree.levels[0]!.weeks[1],
    day: target,
  });
  expect(findDay(tree, "otro")).toBeNull();
});
