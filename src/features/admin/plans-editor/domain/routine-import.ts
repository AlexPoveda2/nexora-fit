// Importar una rutina pegada desde Google Docs (planeación §7.5, endpoints §10.3): la API la lee
// con `POST /admin/routines/parse` sin guardar nada y el editor carga un día en su borrador. Se
// guarda después, con «Guardar día», como cualquier otra edición.

import { AppError } from "@/shared/domain/errors";

import { toDraft, type DayDraft } from "./day-draft";
import type { Block, Exercise, LevelName } from "./plan-tree";

/** Tope de la API para el texto pegado: más largo responde 422 `VALIDATION_ERROR`. */
export const MAX_ROUTINE_TEXT = 200_000;

/** Un día leído del texto. `durationMin` es `null` si la línea del día no traía los minutos. */
export type ParsedDay = {
  week: number;
  number: number;
  title: string;
  durationMin: number | null;
  /** El mismo formato que el `PUT` del día. */
  blocks: Block[];
};

/** Una línea que no encajó en la plantilla, con su número (desde 1). */
export type UnrecognizedLine = { line: number; text: string };

export type RoutinePreview = {
  /** Informativos: no eligen ni crean el plan. */
  planName: string | null;
  level: LevelName | null;
  days: ParsedDay[];
  unrecognized: UnrecognizedLine[];
  /** Los `[[ID]]` citados, normalizados y en orden de aparición. */
  videoIds: string[];
  /** Los que no existen en la biblioteca: guardar un día con uno de ellos responde 422. */
  unknownVideoIds: string[];
};

/** El texto no se puede mandar así (vacío o más largo que el tope de la API). */
export class InvalidRoutineTextError extends AppError {
  constructor(readonly issue: string) {
    super("INVALID_ROUTINE_TEXT", 422);
    this.name = "InvalidRoutineTextError";
  }
}

/** Qué falla en el texto antes de mandarlo, o `undefined` si se puede leer. */
export function routineTextIssue(text: string): string | undefined {
  if (text.trim() === "") return "Pega el texto de la rutina.";
  // Caracteres como los cuenta la API (un emoji es uno, no dos).
  if ([...text].length > MAX_ROUTINE_TEXT) {
    return `El texto es muy largo: máximo ${MAX_ROUTINE_TEXT.toLocaleString("es-CO")} caracteres. Pega menos semanas a la vez.`;
  }
  return undefined;
}

export const parsedDayLabel = (day: Pick<ParsedDay, "week" | "number">) =>
  `Semana ${day.week} · Día ${day.number}`;

/**
 * El día que se propone cargar: el que tiene la misma semana y número que el día que se edita;
 * si no está, el primero.
 */
export function suggestedDayIndex(
  days: Pick<ParsedDay, "week" | "number">[],
  at: { week: number; number: number },
): number {
  const index = days.findIndex((day) => day.week === at.week && day.number === at.number);
  return index < 0 ? 0 : index;
}

/** «3 rondas · 2 min · descanso 1 min»: los datos del ejercicio que trae el texto. */
export function exerciseDetails(exercise: Pick<Exercise, "sets" | "repsOrTime" | "rest">) {
  return [exercise.sets, exercise.repsOrTime, exercise.rest ? `descanso ${exercise.rest}` : null]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

export const exerciseCount = (day: Pick<ParsedDay, "blocks">) =>
  day.blocks.reduce((total, block) => total + block.exercises.length, 0);

/**
 * Carga un día leído en el borrador, sin guardarlo: reemplaza el título, los bloques y la
 * duración. Si el texto no traía los minutos, se queda la duración que ya tenía el día (el `PUT`
 * la exige). Las `key` siguen el contador del borrador para no repetir ninguna.
 */
export function loadParsedDay(draft: DayDraft, day: ParsedDay): DayDraft {
  const loaded = toDraft({ title: day.title, durationMin: 0, blocks: day.blocks }, draft.seq);
  return {
    ...loaded,
    title: day.title.trim() || draft.title,
    durationMin: day.durationMin === null ? draft.durationMin : String(day.durationMin),
  };
}
