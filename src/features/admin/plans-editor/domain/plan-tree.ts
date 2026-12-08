// Árbol de un plan en el editor del panel (endpoints §10.3): plan → nivel → semana → día →
// bloque → ejercicio. Bloques y ejercicios no tienen id: el orden es su posición en el arreglo,
// igual que en el `PUT` del día.

export type BlockType = "warmup" | "main" | "cooldown" | "other";

export type Exercise = {
  name: string;
  sets: string | null;
  repsOrTime: string | null;
  rest: string | null;
  notes: string | null;
  /** IDs de la biblioteca de videos (`BOX-GOL-001`), ordenados por ID como los devuelve la API. */
  videoIds: string[];
};

export type Block = {
  type: BlockType;
  title: string | null;
  exercises: Exercise[];
};

export type Day = {
  id: string;
  number: number;
  title: string;
  durationMin: number;
  blocks: Block[];
};

export type Week = {
  id: string;
  number: number;
  days: Day[];
};

export type LevelName = "basic" | "intermediate" | "custom";

export type Level = {
  id: string;
  name: LevelName;
  order: number;
  /** Resumen público del nivel: se edita a mano, no se calcula de las semanas cargadas. */
  weeksCount: number;
  daysPerWeek: number;
  minutesPerSession: number;
  outcome: string;
  weeks: Week[];
};

export type VideoStatus = "draft" | "processing" | "ready" | "failed";

/** Un video que el plan referencia, para mostrar su título sin pedirlo aparte. */
export type PlanVideoRef = {
  id: string;
  title: string;
  status: VideoStatus;
  sport: string;
  category: string;
};

/** Fila de `/admin/planes`. */
export type PlanSummary = {
  id: string;
  slug: string;
  sport: string;
  name: string;
  isCustom: boolean;
  published: boolean;
};

export type PlanTree = PlanSummary & {
  description: string;
  tagline: string;
  audience: string[];
  equipment: string[];
  imageKey: string | null;
  imageUrl: string;
  sampleVideoId: string | null;
  sampleDayId: string | null;
  extraVideoIds: string[];
  levels: Level[];
  videos: PlanVideoRef[];
};

/** Topes de la API (endpoints §10.3): más semanas o días responden `INVALID_ROUTINE`. */
export const MAX_WEEKS_PER_LEVEL = 52;
export const MAX_DAYS_PER_WEEK = 7;

export const LEVEL_LABEL: Record<LevelName, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
  custom: "Personalizado",
};

export const canAddWeek = (level: Level) => level.weeks.length < MAX_WEEKS_PER_LEVEL;
export const canAddDay = (week: Week) => week.days.length < MAX_DAYS_PER_WEEK;

export type DayLocation = { level: Level; week: Week; day: Day };

/** Dónde está un día dentro del plan, o `null` si no es de este plan (o ya se borró). */
export function findDay(plan: PlanTree, dayId: string): DayLocation | null {
  for (const level of plan.levels) {
    for (const week of level.weeks) {
      const day = week.days.find(({ id }) => id === dayId);
      if (day) return { level, week, day };
    }
  }
  return null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** «2 bloques · 5 ejercicios · 50 min», o «Sin bloques · 50 min» (día recién creado o descanso). */
export function daySummary(day: Day): string {
  const minutes = `${day.durationMin} min`;
  if (day.blocks.length === 0) return `Sin bloques · ${minutes}`;
  const exercises = day.blocks.reduce((total, block) => total + block.exercises.length, 0);
  return [
    plural(day.blocks.length, "bloque", "bloques"),
    plural(exercises, "ejercicio", "ejercicios"),
    minutes,
  ].join(" · ");
}

/** «3 días», para el encabezado de una semana. */
export const weekSummary = (week: Week) =>
  week.days.length === 0 ? "Sin días" : plural(week.days.length, "día", "días");

/** «4 semanas · 3 días · 50 min»: el resumen público del nivel (UX.md, punto medio). */
export const levelSummary = (level: Level) =>
  [
    plural(level.weeksCount, "semana", "semanas"),
    plural(level.daysPerWeek, "día", "días"),
    `${level.minutesPerSession} min`,
  ].join(" · ");
