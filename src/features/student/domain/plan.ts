// Un plan del alumno por dentro (`GET /me/plans/{slug}` y `…/levels/{level}`, endpoints §7):
// niveles → semanas → días → bloques → ejercicios. La rutina la escribe Sam en el panel; el front
// solo la muestra.

/** `custom` solo existe en los planes personalizados, que tienen ese único nivel. */
export type LevelName = "basic" | "intermediate" | "custom";

export const LEVEL_NAMES: readonly LevelName[] = ["basic", "intermediate", "custom"];

// Nombres fijos de los niveles («Voz y textos» de UX.md): nunca el valor crudo de la API.
export const LEVEL_LABEL: Record<LevelName, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
  custom: "Tu plan",
};

export function isLevelName(value: string): value is LevelName {
  return (LEVEL_NAMES as readonly string[]).includes(value);
}

/** Resumen de un nivel para el selector (el mismo de la página pública del deporte). */
export type LevelSummary = {
  level: LevelName;
  weeks: number;
  daysPerWeek: number;
  minutesPerSession: number;
  outcome: string;
};

/** Encabezado de un plan con acceso vigente, estándar o personalizado. */
export type MyPlan = {
  slug: string;
  name: string;
  custom: boolean;
  /** Fin del acceso (ISO, UTC). */
  expiresAt: string;
  /** En el orden de la API (básico, intermedio); un personalizado trae solo `custom`. */
  levels: LevelSummary[];
};

/** El nivel que se abre primero: el primero que trae la API (básico, o el único del personalizado). */
export function defaultLevel(plan: MyPlan): LevelName | null {
  return plan.levels[0]?.level ?? null;
}

export type BlockType = "warmup" | "main" | "cooldown" | "other";

const BLOCK_LABEL: Record<BlockType, string> = {
  warmup: "Calentamiento",
  main: "Trabajo principal",
  cooldown: "Vuelta a la calma",
  other: "Bloque",
};

/** Video de un ejercicio: el ▶ abre el reproductor con su ID. */
export type ExerciseVideo = { id: string; title: string; posterUrl: string | null };

export type Exercise = {
  name: string;
  sets: string | null;
  repsOrTime: string | null;
  rest: string | null;
  notes: string | null;
  /** Ordenados por ID (el editor no guarda su orden). */
  videos: ExerciseVideo[];
};

export type Block = { type: BlockType; title: string | null; exercises: Exercise[] };

export type Day = {
  id: string;
  number: number;
  title: string;
  durationMin: number;
  /** Cuándo se marcó por primera vez; `null` si no está completado. */
  completedAt: string | null;
  /** Vacío = día de descanso. */
  blocks: Block[];
};

export type Week = { number: number; days: Day[] };

export type PlanLevel = {
  plan: { slug: string; name: string };
  level: LevelName;
  weeks: Week[];
};

/** El título que puso Sam o, si no puso ninguno, el nombre del tipo de bloque. */
export function blockTitle(block: Pick<Block, "type" | "title">): string {
  const title = block.title?.trim();
  return title ? title : (BLOCK_LABEL[block.type] ?? BLOCK_LABEL.other);
}

/** «4 rondas · 3 min · Descanso 1 min» (spec `ExerciseRow`): solo lo que Sam escribió. */
export function exerciseDetails(exercise: Pick<Exercise, "sets" | "repsOrTime" | "rest">): string {
  const rest = exercise.rest?.trim();
  const parts = [exercise.sets?.trim(), exercise.repsOrTime?.trim(), rest && `Descanso ${rest}`];
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
}

/**
 * «Día 1 · Guardia y recto» (spec `DayRoutine`). El back titula «Día N» los días que crea solos;
 * ese título no se repite («Día 1», no «Día 1 · Día 1»).
 */
export function dayLabel(day: Pick<Day, "number" | "title">): string {
  const prefix = `Día ${day.number}`;
  const title = day.title.trim();
  return !title || title.toLowerCase() === prefix.toLowerCase() ? prefix : `${prefix} · ${title}`;
}

export type WeekProgress = { completed: number; total: number };

export function weekProgress(week: Week): WeekProgress {
  return {
    completed: week.days.filter((day) => day.completedAt !== null).length,
    total: week.days.length,
  };
}

/** «3 de 5 días» (spec `WeekAccordion`). */
export function weekProgressLabel({ completed, total }: WeekProgress): string {
  return `${completed} de ${total} ${total === 1 ? "día" : "días"}`;
}

/**
 * La semana que se abre al entrar (spec `WeekAccordion`): la primera con días sin completar. Si
 * todo está completo, la última; sin semanas, `null`.
 */
export function firstOpenWeek(weeks: Week[]): number | null {
  const pending = weeks.find((week) => week.days.some((day) => day.completedAt === null));
  return (pending ?? weeks.at(-1))?.number ?? null;
}

/** `completedAt` de un día del nivel; `undefined` si el día no está en él. */
export function dayCompletedAt(level: PlanLevel, dayId: string): string | null | undefined {
  for (const week of level.weeks) {
    const day = week.days.find((candidate) => candidate.id === dayId);
    if (day) return day.completedAt;
  }
  return undefined;
}

/** El nivel con ese día marcado (`completedAt` = fecha) o desmarcado (`null`), sin mutarlo. */
export function withDayCompletedAt(
  level: PlanLevel,
  dayId: string,
  completedAt: string | null,
): PlanLevel {
  return {
    ...level,
    weeks: level.weeks.map((week) =>
      week.days.some((day) => day.id === dayId)
        ? {
            ...week,
            days: week.days.map((day) => (day.id === dayId ? { ...day, completedAt } : day)),
          }
        : week,
    ),
  };
}

/** Un día del nivel con su semana, en el orden en que se entrena (semana, luego día). */
export type DayInWeek = { week: number; day: Day };

export function levelDays(level: Pick<PlanLevel, "weeks">): DayInWeek[] {
  return level.weeks.flatMap((week) => week.days.map((day) => ({ week: week.number, day })));
}

/**
 * El día que se muestra al entrar (issue #187): el primero sin completar; si todo está completo,
 * el último. Sin días, `null`.
 */
export function firstPendingDay(level: Pick<PlanLevel, "weeks">): DayInWeek | null {
  const days = levelDays(level);
  return days.find(({ day }) => day.completedAt === null) ?? days.at(-1) ?? null;
}

/** El día con ese ID y sus vecinos en el orden de entrenamiento, o `null` si no está. */
export function locateDay(
  level: Pick<PlanLevel, "weeks">,
  dayId: string,
): { current: DayInWeek; previous: DayInWeek | null; next: DayInWeek | null } | null {
  const days = levelDays(level);
  const index = days.findIndex(({ day }) => day.id === dayId);
  if (index === -1) return null;
  return {
    current: days[index]!,
    previous: days[index - 1] ?? null,
    next: days[index + 1] ?? null,
  };
}

/** Días completados sobre los del nivel (el avance de un plan personalizado, de un solo nivel). */
export function levelProgress(level: Pick<PlanLevel, "weeks">): WeekProgress {
  const days = levelDays(level);
  return {
    completed: days.filter(({ day }) => day.completedAt !== null).length,
    total: days.length,
  };
}

/** «4 sem · 3 días/sem» bajo el nombre del nivel en el selector (issue #187). */
export function levelSummaryText({
  weeks,
  daysPerWeek,
}: Pick<LevelSummary, "weeks" | "daysPerWeek">) {
  const parts = [weeks > 0 && `${weeks} sem`, daysPerWeek > 0 && `${daysPerWeek} días/sem`];
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
}
