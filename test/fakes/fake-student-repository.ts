import type { StudentRepository } from "@/features/student/application/ports";
import {
  isExpired,
  type DirectAccessDetail,
  type Overview,
} from "@/features/student/domain/overview";
import type { Day, LevelName, MyPlan, PlanLevel } from "@/features/student/domain/plan";
import type { Questionnaire, QuestionnaireAnswers } from "@/features/student/domain/questionnaire";
import type { TechniqueCategory } from "@/features/student/domain/techniques";
import { AppError } from "@/shared/domain/errors";

/** Como la llave de verificación de develop: dos planes, un personalizado y el acceso directo. */
export const sampleOverview: Overview = {
  student: { name: "Laura Gómez", publicId: "A7K4Q9" },
  customPlans: [
    {
      slug: "p-3h8k2q",
      name: "Plan de Laura",
      status: "active",
      expiresAt: "2027-06-27T05:00:00Z",
      whatsappUrl: "https://wa.me/573001234567?text=Hola%20Sam",
    },
  ],
  ownedPlans: [
    {
      slug: "boxeo",
      name: "Boxeo",
      level: "basic",
      expiresAt: "2027-10-23T05:00:00Z",
      renewal: null,
      progress: { completedDays: 5, totalDays: 24 },
      levelUp: null,
    },
    {
      slug: "calistenia",
      name: "Calistenia",
      level: "intermediate",
      expiresAt: "2027-11-02T05:00:00Z",
      renewal: null,
      progress: { completedDays: 0, totalDays: 28 },
      levelUp: null,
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
  directAccess: { active: true, daysLeft: 21, questionnaireCompleted: false },
};

export const samplePlans: MyPlan[] = [
  {
    slug: "boxeo",
    name: "Boxeo",
    custom: false,
    expiresAt: "2027-10-23T05:00:00Z",
    levels: [
      {
        level: "basic",
        weeks: 2,
        daysPerWeek: 2,
        minutesPerSession: 50,
        outcome: "Dominas la guardia y el 1-2",
      },
      {
        level: "intermediate",
        weeks: 1,
        daysPerWeek: 1,
        minutesPerSession: 60,
        outcome: "Combinas golpes y defensas",
      },
    ],
  },
  {
    slug: "p-3h8k2q",
    name: "Plan de Laura",
    custom: true,
    expiresAt: "2027-06-27T05:00:00Z",
    levels: [{ level: "custom", weeks: 1, daysPerWeek: 1, minutesPerSession: 40, outcome: "" }],
  },
];

function sampleDay(id: string, number: number, title: string, completedAt: string | null): Day {
  return {
    id,
    number,
    title,
    durationMin: 50,
    completedAt,
    blocks: [
      {
        type: "warmup",
        title: null,
        exercises: [
          {
            name: "Movilidad articular",
            sets: null,
            repsOrTime: "5 min",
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
            name: "Golpe recto al aire",
            sets: "4 rondas",
            repsOrTime: "3 min",
            rest: "1 min",
            notes: "Gira la cadera en cada golpe",
            videos: [
              { id: "BOX-GOL-001", title: "Golpe recto", posterUrl: null },
              { id: "BOX-GOL-002", title: "Golpe cruzado", posterUrl: null },
            ],
          },
        ],
      },
    ],
  };
}

/**
 * Boxeo básico: semana 1 completa, semana 2 con un día hecho y uno pendiente. Independiente de
 * `sampleOverview`: su progreso («5 de 24») no sale de estos días.
 */
export const sampleLevels: PlanLevel[] = [
  {
    plan: { slug: "boxeo", name: "Boxeo" },
    level: "basic",
    weeks: [
      {
        number: 1,
        days: [
          sampleDay("d-1-1", 1, "Guardia y recto", "2026-12-01T15:00:00Z"),
          sampleDay("d-1-2", 2, "Cruzado", "2026-12-03T15:00:00Z"),
        ],
      },
      {
        number: 2,
        days: [
          sampleDay("d-2-1", 1, "Gancho", "2026-12-08T15:00:00Z"),
          sampleDay("d-2-2", 2, "Combinaciones", null),
        ],
      },
    ],
  },
  {
    plan: { slug: "boxeo", name: "Boxeo" },
    level: "intermediate",
    weeks: [{ number: 1, days: [sampleDay("d-i-1", 1, "Defensas", null)] }],
  },
  {
    plan: { slug: "p-3h8k2q", name: "Plan de Laura" },
    level: "custom",
    weeks: [{ number: 1, days: [sampleDay("d-c-1", 1, "Fuerza", null)] }],
  },
];

/** Técnicas por plan: Boxeo con dos categorías; el personalizado, sin videos. */
export const sampleTechniques: Record<string, TechniqueCategory[]> = {
  boxeo: [
    {
      code: "GOL",
      name: "Golpes",
      videos: [
        {
          id: "BOX-GOL-001",
          title: "Golpe recto",
          posterUrl: "https://poster.example/BOX-GOL-001.jpg",
          durationS: 95,
        },
        { id: "BOX-GOL-002", title: "Golpe cruzado", posterUrl: null, durationS: null },
      ],
    },
    {
      code: "DEF",
      name: "Defensas",
      videos: [{ id: "BOX-DEF-001", title: "Esquiva lateral", posterUrl: null, durationS: 62 }],
    },
  ],
  "p-3h8k2q": [],
};

export const SAM_WHATSAPP_URL =
  "https://wa.me/573001234567?text=Hola%20Sam%2C%20tengo%20acceso%20directo.%20Mi%20ID%20es%20A7K4Q9";

/** Lo que guardó Laura (equipo con una casilla y uno escrito a mano). */
export const sampleQuestionnaire: Questionnaire = {
  goal: "Bajar de peso y aprender a boxear",
  sports: ["BOX", "RUN"],
  level: "basic",
  daysAvailable: 4,
  injuries: "Rodilla derecha",
  equipment: ["Lazo", "Rueda abdominal"],
  age: 29,
  submittedAt: "2026-12-08T22:55:05Z",
  updatedAt: "2026-12-08T22:55:05Z",
};

type Method = keyof StudentRepository;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Área del alumno en memoria. `errors[método][n]` hace fallar la llamada n (desde 0). */
export class FakeStudentRepository implements StudentRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly data: Overview;
  private readonly plans: MyPlan[];
  private readonly levels: PlanLevel[];
  private readonly techniquesBySlug: Record<string, TechniqueCategory[]>;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};
  private gate: Promise<void> | null = null;
  private questionnaire: Questionnaire | null;
  private readonly whatsappUrl: string | null;

  constructor({
    overview = sampleOverview,
    plans = samplePlans,
    levels = sampleLevels,
    techniques = sampleTechniques,
    errors = {},
    questionnaire = null,
    whatsappUrl = SAM_WHATSAPP_URL,
  }: {
    overview?: Overview;
    plans?: MyPlan[];
    levels?: PlanLevel[];
    techniques?: Record<string, TechniqueCategory[]>;
    errors?: Partial<Record<Method, (Error | undefined)[]>>;
    /** Lo que devuelve `getQuestionnaire` (`null`: todavía no lo envió). */
    questionnaire?: Questionnaire | null;
    /** El enlace que daría la API con acceso vigente y cuestionario (`null`: sin número de Sam). */
    whatsappUrl?: string | null;
  } = {}) {
    this.whatsappUrl = whatsappUrl;
    this.questionnaire = clone(questionnaire);
    this.data = clone(overview);
    this.plans = clone(plans);
    this.levels = clone(levels);
    this.techniquesBySlug = clone(techniques);
    this.errors = errors;
  }

  callsTo(method: Method) {
    return this.calls.filter((call) => call.method === method).map((call) => call.args);
  }

  private record(method: Method, args: unknown[]): Error | undefined {
    const index = this.counts[method] ?? 0;
    this.counts[method] = index + 1;
    this.calls.push({ method, args });
    return this.errors[method]?.[index];
  }

  private track(method: Method, args: unknown[]) {
    const error = this.record(method, args);
    if (error) throw error;
  }

  /**
   * Retiene `markDay`/`unmarkDay` (y su error, si lo hay) hasta llamar a la función que devuelve:
   * así la prueba ve el estado optimista antes de que «responda la API».
   */
  holdProgress(): () => void {
    let release: () => void = () => {};
    this.gate = new Promise((resolve) => (release = resolve));
    return () => {
      this.gate = null;
      release();
    };
  }

  /** `completedAt` del día en los datos del fake (lo que devolvería un nuevo `level`). */
  completedAt(dayId: string): string | null | undefined {
    return this.findDay(dayId)?.completedAt;
  }

  private findDay(dayId: string): Day | undefined {
    return this.levels
      .flatMap((level) => level.weeks.flatMap((week) => week.days))
      .find((day) => day.id === dayId);
  }

  private async progress(method: "markDay" | "unmarkDay", dayId: string, completed: boolean) {
    const error = this.record(method, [dayId]);
    await this.gate;
    if (error) throw error;
    const day = this.findDay(dayId);
    if (!day) throw new AppError("NO_ACCESS", 403);
    // Como la API: repetir el PUT no cambia la fecha del primero.
    day.completedAt = completed ? (day.completedAt ?? new Date().toISOString()) : null;
  }

  async overview(): Promise<Overview> {
    this.track("overview", []);
    return clone(this.data);
  }

  /** Como la API: un slug que no tiene (o que no existe) es 403 `NO_ACCESS`, nunca 404. */
  async plan(slug: string): Promise<MyPlan> {
    this.track("plan", [slug]);
    const plan = this.plans.find((p) => p.slug === slug);
    if (!plan) throw new AppError("NO_ACCESS", 403);
    return clone(plan);
  }

  async techniques(slug: string): Promise<TechniqueCategory[]> {
    this.track("techniques", [slug]);
    if (!this.plans.some((p) => p.slug === slug)) throw new AppError("NO_ACCESS", 403);
    return clone(this.techniquesBySlug[slug] ?? []);
  }

  async markDay(dayId: string): Promise<void> {
    await this.progress("markDay", dayId, true);
  }

  async unmarkDay(dayId: string): Promise<void> {
    await this.progress("unmarkDay", dayId, false);
  }

  async level(slug: string, level: LevelName): Promise<PlanLevel> {
    this.track("level", [slug, level]);
    if (!this.plans.some((p) => p.slug === slug)) throw new AppError("NO_ACCESS", 403);
    const found = this.levels.find((l) => l.plan.slug === slug && l.level === level);
    if (!found) throw new AppError("NOT_FOUND", 404);
    return clone(found);
  }

  async getQuestionnaire(): Promise<Questionnaire | null> {
    this.track("getQuestionnaire", []);
    return clone(this.questionnaire);
  }

  /** Como la API: exige acceso directo vigente y conserva la fecha del primer envío. */
  async saveQuestionnaire(answers: QuestionnaireAnswers): Promise<Questionnaire> {
    this.track("saveQuestionnaire", [clone(answers)]);
    if (!this.data.directAccess?.active) throw new AppError("NO_ACCESS", 403);
    const now = new Date().toISOString();
    this.questionnaire = {
      ...clone(answers),
      submittedAt: this.questionnaire?.submittedAt ?? now,
      updatedAt: now,
    };
    this.data.directAccess.questionnaireCompleted = true;
    return clone(this.questionnaire);
  }

  /** Como la API: el enlace solo con acceso vigente y cuestionario enviado; sin compra, inactivo. */
  async directAccess(): Promise<DirectAccessDetail> {
    this.track("directAccess", []);
    const status = this.data.directAccess;
    if (!status) {
      return {
        active: false,
        expiresAt: null,
        daysLeft: 0,
        whatsappUrl: null,
        questionnaireCompleted: false,
      };
    }
    return {
      ...clone(status),
      expiresAt: isExpired(status) ? null : "2026-12-30T05:00:00Z",
      whatsappUrl: !isExpired(status) && status.questionnaireCompleted ? this.whatsappUrl : null,
    };
  }
}
