import { AppError } from "@/shared/domain/errors";

import {
  LEVEL_LABEL,
  MAX_DAYS_PER_WEEK,
  MAX_WEEKS_PER_LEVEL,
  type Level,
  type PlanTree,
} from "./plan-tree";

// Datos públicos del plan y del resumen de cada nivel (spec `PlanPublicForm`, TF-39): lo que se ve
// en /planes/[deporte]. Los topes son los de la API (catalog.py del back): fuera de ellos responde
// `INVALID_PLAN`, así que se revisan antes de mandar.

export const MAX_PLAN_NAME = 120;
export const MAX_PLAN_TAGLINE = 200;
export const MAX_PLAN_DESCRIPTION = 5000;
export const MAX_LIST_ITEMS = 20;
export const MAX_LIST_ITEM = 120;
export const MAX_IMAGE_KEY = 200;
export const MAX_LEVEL_OUTCOME = 200;
export const MAX_MINUTES_PER_SESSION = 600;
export const MAX_EXTRA_VIDEOS = 200;

/** Ruta relativa del bucket (`plans/boxeo.jpg`): sin `/` inicial, sin `..` ni URL completa. */
const IMAGE_KEY = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

/** Lo que cambia del plan (`PATCH /admin/plans/{id}`). `null` quita imagen, muestra o día. */
export type PlanChanges = {
  name?: string;
  tagline?: string;
  description?: string;
  audience?: string[];
  equipment?: string[];
  published?: boolean;
  imageKey?: string | null;
  sampleVideoId?: string | null;
  sampleDayId?: string | null;
};

/** El formulario tal como se escribe: las listas, una por línea. */
export type PlanPublicDraft = {
  name: string;
  tagline: string;
  description: string;
  audience: string;
  equipment: string;
  imageKey: string;
  published: boolean;
  sampleVideoId: string | null;
  sampleDayId: string | null;
};

export type PlanPublicField = Exclude<keyof PlanPublicDraft, "published">;
export type PlanPublicIssues = Partial<Record<PlanPublicField, string>>;

/** Lo mismo que cuenta la API (Python): caracteres, no unidades UTF-16. */
const length = (text: string) => [...text].length;

/** Una línea por elemento: sin espacios de más ni líneas vacías (como la API). */
export function toList(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function toPublicDraft(plan: PlanTree): PlanPublicDraft {
  return {
    name: plan.name,
    tagline: plan.tagline,
    description: plan.description,
    audience: plan.audience.join("\n"),
    equipment: plan.equipment.join("\n"),
    imageKey: plan.imageKey ?? "",
    published: plan.published,
    sampleVideoId: plan.sampleVideoId,
    sampleDayId: plan.sampleDayId,
  };
}

function tooLong(text: string, max: number): string | undefined {
  return length(text) > max ? `Máximo ${max} caracteres.` : undefined;
}

function listIssue(text: string): string | undefined {
  const items = toList(text);
  if (items.length > MAX_LIST_ITEMS) return `Máximo ${MAX_LIST_ITEMS} líneas.`;
  if (items.some((item) => length(item) > MAX_LIST_ITEM)) {
    return `Cada línea, máximo ${MAX_LIST_ITEM} caracteres.`;
  }
  return undefined;
}

export function validatePublic(draft: PlanPublicDraft): PlanPublicIssues {
  const issues: PlanPublicIssues = {};
  const name = draft.name.trim();
  const imageKey = draft.imageKey.trim();
  const set = (field: PlanPublicField, message: string | undefined) => {
    if (message) issues[field] = message;
  };
  set("name", name ? tooLong(name, MAX_PLAN_NAME) : "Escribe el nombre del plan.");
  set("tagline", tooLong(draft.tagline.trim(), MAX_PLAN_TAGLINE));
  set("description", tooLong(draft.description.trim(), MAX_PLAN_DESCRIPTION));
  set("audience", listIssue(draft.audience));
  set("equipment", listIssue(draft.equipment));
  set(
    "imageKey",
    tooLong(imageKey, MAX_IMAGE_KEY) ??
      (imageKey && !IMAGE_KEY.test(imageKey)
        ? "Es una ruta del bucket, como plans/boxeo.jpg (sin / al inicio ni ..)."
        : undefined),
  );
  return issues;
}

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * Los problemas de lo que cambió frente al plan guardado: un dato viejo que no se tocó (una foto
 * guardada por otra vía) no impide guardar lo demás; la API ya lo aceptó.
 */
export function publicIssues(draft: PlanPublicDraft, plan: PlanTree): PlanPublicIssues {
  const changed = publicChanges(draft, plan);
  const issues = validatePublic(draft);
  return Object.fromEntries(
    Object.entries(issues).filter(([field]) => field in changed),
  ) as PlanPublicIssues;
}

/** Si el día o la muestra ya no están en el plan (se borró el día), el borrador los suelta. */
export function dropMissing(draft: PlanPublicDraft, plan: PlanTree): PlanPublicDraft {
  const dayExists =
    draft.sampleDayId === null || dayOptions(plan).some(({ id }) => id === draft.sampleDayId);
  return dayExists ? draft : { ...draft, sampleDayId: null };
}

/** Solo lo que cambió frente al plan guardado, ya limpio (el `PATCH` es parcial). */
export function publicChanges(draft: PlanPublicDraft, plan: PlanTree): PlanChanges {
  const changes: PlanChanges = {};
  const name = draft.name.trim();
  const tagline = draft.tagline.trim();
  const description = draft.description.trim();
  const audience = toList(draft.audience);
  const equipment = toList(draft.equipment);
  const imageKey = draft.imageKey.trim() || null;
  if (name !== plan.name) changes.name = name;
  if (tagline !== plan.tagline) changes.tagline = tagline;
  if (description !== plan.description) changes.description = description;
  if (!sameList(audience, plan.audience)) changes.audience = audience;
  if (!sameList(equipment, plan.equipment)) changes.equipment = equipment;
  if (draft.published !== plan.published) changes.published = draft.published;
  if (imageKey !== plan.imageKey) changes.imageKey = imageKey;
  if (draft.sampleVideoId !== plan.sampleVideoId) changes.sampleVideoId = draft.sampleVideoId;
  if (draft.sampleDayId !== plan.sampleDayId) changes.sampleDayId = draft.sampleDayId;
  return changes;
}

export const hasChanges = (changes: object) => Object.keys(changes).length > 0;

/** El formulario no se puede guardar así: `issues` dice qué corregir. */
export class InvalidPlanFormError<Field extends string> extends AppError {
  constructor(readonly issues: Partial<Record<Field, string>>) {
    // Sin texto para la persona: cada problema ya trae su mensaje junto al campo.
    super("INVALID_PLAN_FORM", 422);
    this.name = "InvalidPlanFormError";
  }
}

/** Un día del plan para elegir como «día de ejemplo». */
export type DayOption = { id: string; label: string };

/** Todos los días del plan en orden, con dónde están («Básico · Semana 1 · Día 2: Defensa»). */
export function dayOptions(plan: PlanTree): DayOption[] {
  return plan.levels.flatMap((level) =>
    level.weeks.flatMap((week) =>
      week.days.map((day) => ({
        id: day.id,
        label: `${LEVEL_LABEL[level.name]} · Semana ${week.number} · Día ${day.number}: ${day.title}`,
      })),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Resumen público del nivel (`PATCH /admin/levels/{id}`): no se calcula de las semanas cargadas.

export type LevelChanges = {
  weeksCount?: number;
  daysPerWeek?: number;
  minutesPerSession?: number;
  outcome?: string;
};

export type LevelDraft = {
  weeksCount: string;
  daysPerWeek: string;
  minutesPerSession: string;
  outcome: string;
};

export type LevelIssues = Partial<Record<keyof LevelDraft, string>>;

export function toLevelDraft(level: Level): LevelDraft {
  return {
    weeksCount: String(level.weeksCount),
    daysPerWeek: String(level.daysPerWeek),
    minutesPerSession: String(level.minutesPerSession),
    outcome: level.outcome,
  };
}

const WHOLE = /^\d+$/;

function rangeIssue(text: string, max: number): string | undefined {
  const value = text.trim();
  if (!value) return "Escribe un número.";
  if (!WHOLE.test(value) || Number(value) > max) return `Un número entero de 0 a ${max}.`;
  return undefined;
}

export function validateLevel(draft: LevelDraft): LevelIssues {
  const issues: LevelIssues = {};
  const set = (field: keyof LevelDraft, message: string | undefined) => {
    if (message) issues[field] = message;
  };
  set("weeksCount", rangeIssue(draft.weeksCount, MAX_WEEKS_PER_LEVEL));
  set("daysPerWeek", rangeIssue(draft.daysPerWeek, MAX_DAYS_PER_WEEK));
  set("minutesPerSession", rangeIssue(draft.minutesPerSession, MAX_MINUTES_PER_SESSION));
  set("outcome", tooLong(draft.outcome.trim(), MAX_LEVEL_OUTCOME));
  return issues;
}

/** Si el borrador del nivel es distinto de lo guardado (como texto: «06» y «6» cuentan igual). */
export function isLevelDirty(draft: LevelDraft, level: Level): boolean {
  const saved = toLevelDraft(level);
  return (Object.keys(saved) as (keyof LevelDraft)[]).some((field) =>
    field === "outcome"
      ? draft.outcome.trim() !== saved.outcome
      : draft[field].trim() !== saved[field] &&
        !(WHOLE.test(draft[field].trim()) && Number(draft[field]) === Number(saved[field])),
  );
}

/** Los problemas de lo que cambió del nivel (un dato viejo que no se tocó no bloquea). */
export function levelIssues(draft: LevelDraft, level: Level): LevelIssues {
  const saved = toLevelDraft(level);
  const issues = validateLevel(draft);
  return Object.fromEntries(
    Object.entries(issues).filter(
      ([field]) =>
        draft[field as keyof LevelDraft].trim() !== saved[field as keyof LevelDraft].trim(),
    ),
  ) as LevelIssues;
}

/** Solo lo que cambió del resumen del nivel. Supone un borrador ya validado. */
export function levelChanges(draft: LevelDraft, level: Level): LevelChanges {
  const changes: LevelChanges = {};
  const weeksCount = Number(draft.weeksCount.trim());
  const daysPerWeek = Number(draft.daysPerWeek.trim());
  const minutesPerSession = Number(draft.minutesPerSession.trim());
  const outcome = draft.outcome.trim();
  if (weeksCount !== level.weeksCount) changes.weeksCount = weeksCount;
  if (daysPerWeek !== level.daysPerWeek) changes.daysPerWeek = daysPerWeek;
  if (minutesPerSession !== level.minutesPerSession) {
    changes.minutesPerSession = minutesPerSession;
  }
  if (outcome !== level.outcome) changes.outcome = outcome;
  return changes;
}
