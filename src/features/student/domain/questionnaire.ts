// Cuestionario del acceso directo (planeación §9.3, endpoints §7): lo llena el alumno después de
// pagar para que Sam llegue a la conversación sabiendo qué necesita. Son datos de salud (lesiones,
// edad): no van a analítica ni a logs (guía front §9.1). Los topes son los de la API.

import { AppError } from "@/shared/domain/errors";

export type QuestionnaireSport = "BOX" | "CAL" | "RUN" | "GYM";
export type FitnessLevel = "basic" | "intermediate" | "advanced";

export const QUESTIONNAIRE_SPORTS: readonly QuestionnaireSport[] = ["BOX", "CAL", "RUN", "GYM"];
export const SPORT_LABEL: Record<QuestionnaireSport, string> = {
  BOX: "Boxeo",
  CAL: "Calistenia",
  RUN: "Running",
  GYM: "Gimnasio",
};

export const FITNESS_LEVELS: readonly FitnessLevel[] = ["basic", "intermediate", "advanced"];
export const FITNESS_LEVEL_LABEL: Record<FitnessLevel, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
  advanced: "Avanzado",
};

export const GOAL_MAX = 500;
export const INJURIES_MAX = 500;
export const EQUIPMENT_MAX_ITEMS = 20;
export const EQUIPMENT_ITEM_MAX = 60;
export const AGE_MIN = 13;
export const AGE_MAX = 100;
export const DAYS_MIN = 1;
export const DAYS_MAX = 7;

/**
 * Equipo que se marca con una casilla (spec `QuestionnaireForm`). Lo demás se escribe en «Otro
 * equipo», separado por comas: la API acepta cualquier texto.
 */
export const EQUIPMENT_OPTIONS: readonly string[] = [
  "Lazo",
  "Guantes y vendas",
  "Saco de boxeo",
  "Barra de dominadas",
  "Paralelas",
  "Bandas elásticas",
  "Mancuernas",
  "Gimnasio completo",
];

/** Lo que se envía (`PUT /me/questionnaire`). */
export type QuestionnaireAnswers = {
  goal: string;
  sports: QuestionnaireSport[];
  level: FitnessLevel;
  daysAvailable: number;
  /** `null` si no tiene lesiones o no las quiso contar. */
  injuries: string | null;
  equipment: string[];
  age: number;
};

/** Lo guardado (`GET /me/questionnaire`). */
export type Questionnaire = QuestionnaireAnswers & {
  /** Primer envío (ISO, UTC); no cambia al editar. */
  submittedAt: string;
  updatedAt: string;
};

export type QuestionnaireField = keyof QuestionnaireAnswers;

const API_FIELDS: Record<string, QuestionnaireField> = {
  goal: "goal",
  sports: "sports",
  level: "level",
  days_available: "daysAvailable",
  injuries: "injuries",
  equipment: "equipment",
  age: "age",
};

/**
 * El campo que rechazó la API (422 `INVALID_QUESTIONNAIRE` con `details.field`), para marcarlo.
 * `null` para cualquier otro error o un campo que no conocemos.
 */
export function rejectedField(error: unknown): QuestionnaireField | null {
  if (!(error instanceof AppError) || error.code !== "INVALID_QUESTIONNAIRE") return null;
  const { details } = error;
  const field =
    details !== null && typeof details === "object" && "field" in details ? details.field : null;
  return typeof field === "string" ? (API_FIELDS[field] ?? null) : null;
}

/** «Bandas, rueda abdominal» → `["Bandas", "rueda abdominal"]`. */
export function parseOtherEquipment(other: string): string[] {
  return other
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/**
 * La lista que se envía: las casillas en el orden del formulario y luego lo escrito, sin vacíos
 * ni repetidos (sin distinguir mayúsculas), como los guarda la API.
 */
export function combineEquipment(checked: readonly string[], other: string): string[] {
  const all = [
    ...EQUIPMENT_OPTIONS.filter((option) => checked.includes(option)),
    ...parseOtherEquipment(other),
  ];
  const seen = new Set<string>();
  return all.filter((item) => {
    const key = item.toLocaleLowerCase("es");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Al revés, para precargar: lo que coincide con una casilla se marca y el resto va a «Otro». */
export function splitEquipment(equipment: readonly string[]): { checked: string[]; other: string } {
  const byKey = new Map(
    EQUIPMENT_OPTIONS.map((option) => [option.toLocaleLowerCase("es"), option]),
  );
  const checked: string[] = [];
  const other: string[] = [];
  for (const item of equipment) {
    const option = byKey.get(item.trim().toLocaleLowerCase("es"));
    if (option) checked.push(option);
    else other.push(item);
  }
  return { checked, other: other.join(", ") };
}

/** Textos sin espacios de más; lesiones vacías como `null` (la API trata `""` igual). */
export function normalizeAnswers(answers: QuestionnaireAnswers): QuestionnaireAnswers {
  const injuries = answers.injuries?.trim() ?? "";
  return {
    ...answers,
    goal: answers.goal.trim(),
    sports: QUESTIONNAIRE_SPORTS.filter((sport) => answers.sports.includes(sport)),
    injuries: injuries === "" ? null : injuries,
    equipment: combineEquipment([], answers.equipment.join(",")),
  };
}
