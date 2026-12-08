import type {
  DayChanges,
  PlansEditorRepository,
} from "@/features/admin/plans-editor/application/ports";
import type { DayContent } from "@/features/admin/plans-editor/domain/day-draft";
import type {
  Day,
  Level,
  PlanSummary,
  PlanTree,
  Week,
} from "@/features/admin/plans-editor/domain/plan-tree";
import { AppError } from "@/shared/domain/errors";

export const PLAN_ID = "03a46d0f-99ff-4260-ba29-ad7a3f68af44";
export const BASIC_ID = "f61df75d-e63d-4c0a-af2e-bac1a5cc06cf";
export const INTERMEDIATE_ID = "9ff04a82-36c2-43d2-8294-be75c9f1aa1d";
export const WEEK_ID = "39c9c1f9-bc6a-4e11-9290-26f9f8281469";
export const DAY_ID = "e645c03f-2c21-41d1-8c51-1654d31e2b2e";

export function sampleDay(overrides: Partial<Day> = {}): Day {
  return {
    id: DAY_ID,
    number: 1,
    title: "Guardia y recto",
    durationMin: 50,
    blocks: [
      {
        type: "warmup",
        title: "Calentamiento",
        exercises: [
          {
            name: "Movilidad articular general",
            sets: null,
            repsOrTime: "5 min",
            rest: null,
            notes: null,
            videoIds: [],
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
            repsOrTime: "2 min",
            rest: "1 min",
            notes: null,
            videoIds: ["BOX-GOL-001", "BOX-GOL-002"],
          },
        ],
      },
    ],
    ...overrides,
  };
}

/** Boxeo como en la base de develop: el básico con una semana de un día y el intermedio vacío. */
export function samplePlanTree(overrides: Partial<PlanTree> = {}): PlanTree {
  return {
    id: PLAN_ID,
    slug: "boxeo",
    sport: "BOX",
    name: "Boxeo",
    isCustom: false,
    published: true,
    description: "Guardia, golpes y defensas desde cero.",
    tagline: "Aprende a boxear desde cero.",
    audience: ["Nunca has boxeado"],
    equipment: ["Guantes", "Vendas"],
    imageKey: null,
    imageUrl: "",
    sampleVideoId: "BOX-GOL-001",
    sampleDayId: DAY_ID,
    extraVideoIds: [],
    levels: [
      {
        id: BASIC_ID,
        name: "basic",
        order: 1,
        weeksCount: 4,
        daysPerWeek: 3,
        minutesPerSession: 50,
        outcome: "Dominas los fundamentos.",
        weeks: [{ id: WEEK_ID, number: 1, days: [sampleDay()] }],
      },
      {
        id: INTERMEDIATE_ID,
        name: "intermediate",
        order: 2,
        weeksCount: 4,
        daysPerWeek: 4,
        minutesPerSession: 60,
        outcome: "Avanzas al siguiente nivel.",
        weeks: [],
      },
    ],
    videos: [
      { id: "BOX-GOL-001", title: "Golpe recto", status: "ready", sport: "BOX", category: "GOL" },
      { id: "BOX-GOL-002", title: "Golpe cruzado", status: "ready", sport: "BOX", category: "GOL" },
    ],
    ...overrides,
  };
}

export const samplePlans: PlanSummary[] = [
  { id: PLAN_ID, slug: "boxeo", sport: "BOX", name: "Boxeo", isCustom: false, published: true },
  {
    id: "d484b661-9c00-456f-a552-5635c10472c6",
    slug: "calistenia",
    sport: "CAL",
    name: "Calistenia",
    isCustom: false,
    published: false,
  },
  {
    id: "5b0e2f9a-1c3d-4e5f-8a7b-9c0d1e2f3a4b",
    slug: "personalizado-laura",
    sport: "BOX",
    name: "Plan de Laura",
    isCustom: true,
    published: true,
  },
];

type Method = keyof PlansEditorRepository;

type FakePlansEditorOptions = {
  plans?: PlanSummary[] | Error;
  /** Árboles que conoce `get` por id; un `Error` hace que falle. Sin entrada: `NOT_FOUND`. */
  trees?: Record<string, PlanTree | Error>;
  /** Errores sucesivos por método; `undefined` en la lista = ese intento sale bien. */
  errors?: Partial<Record<Method, (Error | undefined)[]>>;
  /** IDs de la biblioteca: guardar un día con otro falla con `UNKNOWN_VIDEO_IDS`. */
  libraryIds?: string[];
};

/** Los videos de la biblioteca de prueba (los de `samplePlanTree` y uno general). */
export const LIBRARY_IDS = ["BOX-GOL-001", "BOX-GOL-002", "BOX-GOL-003", "GEN-MOV-001"];

let nextId = 1;
const newId = () => `nuevo-${nextId++}`;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const renumber = <T extends { number: number }>(items: T[]) =>
  items.forEach((item, index) => (item.number = index + 1));

/**
 * Editor de planes en memoria que imita las reglas de la API (endpoints §10.3): lo nuevo va al
 * final, borrar renumera, copiar crea ids nuevos y toda edición devuelve el árbol completo.
 */
export class FakePlansEditorRepository implements PlansEditorRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly plans: PlanSummary[] | Error;
  private readonly trees: Record<string, PlanTree | Error>;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};
  private readonly libraryIds: string[];

  constructor({
    plans = samplePlans,
    trees = { [PLAN_ID]: samplePlanTree() },
    errors = {},
    libraryIds = LIBRARY_IDS,
  }: FakePlansEditorOptions = {}) {
    this.libraryIds = libraryIds;
    this.plans = plans;
    this.trees = clone(trees);
    for (const [id, tree] of Object.entries(trees))
      if (tree instanceof Error) this.trees[id] = tree;
    this.errors = errors;
  }

  /** El árbol guardado ahora mismo (para revisar qué quedó después de una edición). */
  tree(planId = PLAN_ID): PlanTree {
    const tree = this.trees[planId];
    if (!tree || tree instanceof Error) throw new Error(`sin árbol ${planId}`);
    return tree;
  }

  callsTo(method: Method) {
    return this.calls.filter((call) => call.method === method).map((call) => call.args);
  }

  private track(method: Method, args: unknown[]) {
    const index = this.counts[method] ?? 0;
    this.counts[method] = index + 1;
    this.calls.push({ method, args });
    const error = this.errors[method]?.[index];
    if (error) throw error;
  }

  private find<T>(pick: (tree: PlanTree) => T | undefined): { tree: PlanTree; found: T } {
    for (const tree of Object.values(this.trees)) {
      if (tree instanceof Error) continue;
      const found = pick(tree);
      if (found !== undefined) return { tree, found };
    }
    throw new AppError("NOT_FOUND", 404);
  }

  private findLevel(levelId: string) {
    return this.find((tree) => tree.levels.find((level) => level.id === levelId));
  }

  private findWeek(weekId: string) {
    return this.find((tree) => {
      for (const level of tree.levels) {
        const week = level.weeks.find(({ id }) => id === weekId);
        if (week) return { level, week };
      }
      return undefined;
    });
  }

  private findDay(dayId: string) {
    return this.find((tree) => {
      for (const level of tree.levels) {
        for (const week of level.weeks) {
          const day = week.days.find(({ id }) => id === dayId);
          if (day) return { level, week, day };
        }
      }
      return undefined;
    });
  }

  private copyWeek(weekId: string): Week {
    const { found } = this.findWeek(weekId);
    const copy = clone(found.week);
    copy.id = newId();
    copy.days.forEach((day) => (day.id = newId()));
    return copy;
  }

  async list(): Promise<PlanSummary[]> {
    this.track("list", []);
    if (this.plans instanceof Error) throw this.plans;
    return this.plans;
  }

  async get(planId: string): Promise<PlanTree> {
    this.track("get", [planId]);
    const tree = this.trees[planId];
    if (tree instanceof Error) throw tree;
    if (!tree) throw new AppError("NOT_FOUND", 404);
    return clone(tree);
  }

  async addWeek(levelId: string, copyFrom?: string): Promise<PlanTree> {
    this.track("addWeek", [levelId, copyFrom]);
    const { tree, found: level } = this.findLevel(levelId);
    if (level.weeks.length >= 52) throw new AppError("INVALID_ROUTINE", 422);
    const week: Week = copyFrom ? this.copyWeek(copyFrom) : { id: newId(), number: 0, days: [] };
    level.weeks.push(week);
    renumber(level.weeks);
    return clone(tree);
  }

  async removeWeek(weekId: string): Promise<PlanTree> {
    this.track("removeWeek", [weekId]);
    const { tree, found } = this.findWeek(weekId);
    const { level, week } = found;
    level.weeks = level.weeks.filter(({ id }) => id !== weekId);
    renumber(level.weeks);
    if (week.days.some(({ id }) => id === tree.sampleDayId)) tree.sampleDayId = null;
    return clone(tree);
  }

  async addDay(weekId: string, copyFrom?: string): Promise<PlanTree> {
    this.track("addDay", [weekId, copyFrom]);
    const { tree, found } = this.findWeek(weekId);
    const { level, week } = found as { level: Level; week: Week };
    if (week.days.length >= 7) throw new AppError("INVALID_ROUTINE", 422);
    const n = week.days.length + 1;
    const day: Day = copyFrom
      ? { ...clone(this.findDay(copyFrom).found.day), id: newId() }
      : {
          id: newId(),
          number: n,
          title: `Día ${n}`,
          durationMin: level.minutesPerSession,
          blocks: [],
        };
    week.days.push(day);
    renumber(week.days);
    return clone(tree);
  }

  async updateDay(dayId: string, changes: DayChanges): Promise<PlanTree> {
    this.track("updateDay", [dayId, changes]);
    const { tree, found } = this.findDay(dayId);
    const { week, day } = found;
    if (changes.title !== undefined) day.title = changes.title;
    if (changes.durationMin !== undefined) day.durationMin = changes.durationMin;
    if (changes.number !== undefined) {
      if (changes.number < 1 || changes.number > week.days.length) {
        throw new AppError("INVALID_ROUTINE", 422);
      }
      week.days = week.days.filter(({ id }) => id !== dayId);
      week.days.splice(changes.number - 1, 0, day);
      renumber(week.days);
    }
    return clone(tree);
  }

  async removeDay(dayId: string): Promise<PlanTree> {
    this.track("removeDay", [dayId]);
    const { tree, found } = this.findDay(dayId);
    found.week.days = found.week.days.filter(({ id }) => id !== dayId);
    renumber(found.week.days);
    if (tree.sampleDayId === dayId) tree.sampleDayId = null;
    return clone(tree);
  }

  async saveDayContent(dayId: string, content: DayContent): Promise<PlanTree> {
    this.track("saveDayContent", [dayId, clone(content)]);
    const { tree, found } = this.findDay(dayId);
    const used = content.blocks.flatMap((block) => block.exercises.flatMap((e) => e.videoIds));
    const unknown = [...new Set(used.filter((id) => !this.libraryIds.includes(id)))].sort();
    if (unknown.length > 0) {
      throw new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, { video_ids: unknown });
    }
    Object.assign(found.day, clone(content));
    return clone(tree);
  }
}
