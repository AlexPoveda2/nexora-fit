// Modelo de edición de un día en el panel (TF-36, planeación front §3.6): el editor carga el día,
// se edita en el navegador y se guarda con un solo `PUT /admin/days/{id}/content` (endpoints
// §10.3). Bloques y ejercicios no tienen id en la API (el orden es la posición), así que el
// borrador les pone una `key` propia para que la UI los siga al moverlos. Todo es inmutable: cada
// función devuelve un borrador nuevo.

import { AppError } from "@/shared/domain/errors";

import type { Block, BlockType, Day, Exercise } from "./plan-tree";

export type ExerciseDraft = {
  key: string;
  name: string;
  sets: string;
  repsOrTime: string;
  rest: string;
  notes: string;
  /** En el orden en que se agregaron; la API los guarda ordenados por ID. */
  videoIds: string[];
};

export type BlockDraft = {
  key: string;
  type: BlockType;
  title: string;
  exercises: ExerciseDraft[];
};

export type DayDraft = {
  title: string;
  /** Texto del campo: se valida como entero al guardar. */
  durationMin: string;
  blocks: BlockDraft[];
  /** Contador para las `key` nuevas (sin `Math.random` ni fechas: el dominio es puro). */
  seq: number;
};

/** Lo que se manda en el `PUT`: textos vacíos como `null`, sin espacios de más. */
export type DayContent = {
  title: string;
  durationMin: number;
  blocks: Block[];
};

export type ExerciseField = "name" | "sets" | "repsOrTime" | "rest" | "notes";

// Topes de la API (endpoints §10.3): pasarlos responde 422 `INVALID_ROUTINE`.
export const MAX_BLOCKS = 20;
export const MAX_EXERCISES_PER_BLOCK = 50;
export const MAX_VIDEOS_PER_EXERCISE = 10;
export const MAX_DAY_TITLE = 120;
export const MAX_DURATION_MIN = 600;
export const MAX_BLOCK_TITLE = 120;
export const MAX_EXERCISE_NAME = 160;
export const MAX_SHORT_FIELD = 60;
export const MAX_NOTES = 300;

/** Nombres fijos de los tipos de bloque: la UI nunca muestra el valor crudo de la API. */
export const BLOCK_TYPE_LABEL: Record<BlockType, string> = {
  warmup: "Calentamiento",
  main: "Trabajo principal",
  cooldown: "Vuelta a la calma",
  other: "Otro",
};

export const BLOCK_TYPES: readonly BlockType[] = ["warmup", "main", "cooldown", "other"];

/** El título que se escribió o, si está vacío, el nombre del tipo («Calentamiento»). */
export function blockLabel(block: Pick<BlockDraft, "type" | "title">): string {
  return block.title.trim() || BLOCK_TYPE_LABEL[block.type];
}

// ---------------------------------------------------------------------------------------------
// Crear el borrador

function exerciseDraft(exercise: Exercise, key: string): ExerciseDraft {
  return {
    key,
    name: exercise.name,
    sets: exercise.sets ?? "",
    repsOrTime: exercise.repsOrTime ?? "",
    rest: exercise.rest ?? "",
    notes: exercise.notes ?? "",
    videoIds: [...exercise.videoIds],
  };
}

/**
 * El borrador de un día tal como está guardado. Al recargarlo en el mismo editor (después de
 * guardar), `startSeq` sigue el contador del borrador anterior: así ninguna `key` vieja (por
 * ejemplo la de un «Deshacer» pendiente) se repite.
 */
export function toDraft(
  day: Pick<Day, "title" | "durationMin" | "blocks">,
  startSeq = 0,
): DayDraft {
  let seq = startSeq;
  const blocks = day.blocks.map((block) => ({
    key: `b${++seq}`,
    type: block.type,
    title: block.title ?? "",
    exercises: block.exercises.map((exercise) => exerciseDraft(exercise, `e${++seq}`)),
  }));
  return { title: day.title, durationMin: String(day.durationMin), blocks, seq };
}

/**
 * El borrador del día recién guardado conservando las keys del que se envió (por posición): la UI
 * no se vuelve a montar y lo que estaba escrito a medias (un ID de video sin agregar) sigue ahí.
 */
export function rebaseDraft(
  previous: DayDraft,
  saved: Pick<Day, "title" | "durationMin" | "blocks">,
): DayDraft {
  const next = toDraft(saved, previous.seq);
  return {
    ...next,
    blocks: next.blocks.map((block, b) => {
      const old = previous.blocks[b];
      return {
        ...block,
        key: old?.key ?? block.key,
        exercises: block.exercises.map((exercise, e) => ({
          ...exercise,
          key: old?.exercises[e]?.key ?? exercise.key,
        })),
      };
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Utilidades de listas

/** Mueve el elemento `index` una posición (`-1` arriba, `1` abajo). Fuera de rango, igual. */
function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function insertAt<T>(items: T[], index: number, item: T): T[] {
  const at = Math.max(0, Math.min(index, items.length));
  return [...items.slice(0, at), item, ...items.slice(at)];
}

const indexOfKey = (items: { key: string }[], key: string) =>
  items.findIndex((item) => item.key === key);

/** El número de una `key` (`b12` → 12), para que el contador nunca vuelva a darla. */
const keyNumber = (key: string) => Number(key.slice(1)) || 0;

/** Primero, último: para apagar «Mover arriba» y «Mover abajo» (UX.md). */
export function position(items: { key: string }[], key: string) {
  const index = indexOfKey(items, key);
  return { isFirst: index === 0, isLast: index === items.length - 1 };
}

const findExercise = (draft: DayDraft, blockKey: string, exerciseKey: string) =>
  draft.blocks
    .find(({ key }) => key === blockKey)
    ?.exercises.find(({ key }) => key === exerciseKey);

function updateBlocks(
  draft: DayDraft,
  blockKey: string,
  update: (block: BlockDraft) => BlockDraft,
): DayDraft {
  if (indexOfKey(draft.blocks, blockKey) < 0) return draft;
  return {
    ...draft,
    blocks: draft.blocks.map((block) => (block.key === blockKey ? update(block) : block)),
  };
}

function updateExercises(
  draft: DayDraft,
  blockKey: string,
  update: (exercises: ExerciseDraft[]) => ExerciseDraft[],
): DayDraft {
  return updateBlocks(draft, blockKey, (block) => ({
    ...block,
    exercises: update(block.exercises),
  }));
}

// ---------------------------------------------------------------------------------------------
// Datos del día

export function setDayTitle(draft: DayDraft, title: string): DayDraft {
  return { ...draft, title };
}

export function setDuration(draft: DayDraft, durationMin: string): DayDraft {
  return { ...draft, durationMin };
}

// ---------------------------------------------------------------------------------------------
// Bloques

/**
 * El tipo que sigue en un día típico: calentamiento → trabajo principal → vuelta a la calma; si
 * ya terminó en vuelta a la calma (u otro), «Otro».
 */
export function nextBlockType(blocks: BlockDraft[]): BlockType {
  const last = blocks.at(-1)?.type;
  if (!last) return "warmup";
  if (last === "warmup") return "main";
  if (last === "main") return "cooldown";
  return "other";
}

export const canAddBlock = (draft: DayDraft) => draft.blocks.length < MAX_BLOCKS;

/** Agrega un bloque vacío al final con el tipo que sigue (`nextBlockType`). */
export function addBlock(draft: DayDraft): DayDraft {
  if (!canAddBlock(draft)) return draft;
  const seq = draft.seq + 1;
  const block: BlockDraft = {
    key: `b${seq}`,
    type: nextBlockType(draft.blocks),
    title: "",
    exercises: [],
  };
  return { ...draft, seq, blocks: [...draft.blocks, block] };
}

export function updateBlock(
  draft: DayDraft,
  blockKey: string,
  changes: Partial<Pick<BlockDraft, "type" | "title">>,
): DayDraft {
  return updateBlocks(draft, blockKey, (block) => ({ ...block, ...changes }));
}

export function moveBlock(draft: DayDraft, blockKey: string, direction: -1 | 1): DayDraft {
  const blocks = moveItem(draft.blocks, indexOfKey(draft.blocks, blockKey), direction);
  return blocks === draft.blocks ? draft : { ...draft, blocks };
}

/** Lo que hace falta para «Deshacer» un borrado: qué se quitó y de dónde. */
export type RemovedBlock = { block: BlockDraft; index: number };
export type RemovedExercise = { blockKey: string; exercise: ExerciseDraft; index: number };

export function removeBlock(
  draft: DayDraft,
  blockKey: string,
): { draft: DayDraft; removed: RemovedBlock | null } {
  const index = indexOfKey(draft.blocks, blockKey);
  const block = draft.blocks[index];
  if (!block) return { draft, removed: null };
  return {
    draft: { ...draft, blocks: draft.blocks.filter((item) => item.key !== blockKey) },
    removed: { block, index },
  };
}

/** Resultado de «Deshacer»: `restored` es `false` si no se pudo (la UI lo explica). */
export type Restore = { draft: DayDraft; restored: boolean };

/**
 * «Deshacer» el borrado de un bloque: vuelve a su posición (o al final, si ahora hay menos). Si
 * ya volvió, no cambia nada; si el día llegó al tope de bloques, no se puede.
 */
export function restoreBlock(draft: DayDraft, { block, index }: RemovedBlock): Restore {
  if (indexOfKey(draft.blocks, block.key) >= 0) return { draft, restored: true };
  if (!canAddBlock(draft)) return { draft, restored: false };
  const seq = Math.max(draft.seq, ...[block, ...block.exercises].map(({ key }) => keyNumber(key)));
  return { draft: { ...draft, seq, blocks: insertAt(draft.blocks, index, block) }, restored: true };
}

// ---------------------------------------------------------------------------------------------
// Ejercicios

export const canAddExercise = (block: BlockDraft) =>
  block.exercises.length < MAX_EXERCISES_PER_BLOCK;

/** Agrega un ejercicio vacío al final del bloque. */
export function addExercise(draft: DayDraft, blockKey: string): DayDraft {
  const block = draft.blocks.find(({ key }) => key === blockKey);
  if (!block || !canAddExercise(block)) return draft;
  const seq = draft.seq + 1;
  const exercise: ExerciseDraft = {
    key: `e${seq}`,
    name: "",
    sets: "",
    repsOrTime: "",
    rest: "",
    notes: "",
    videoIds: [],
  };
  return { ...updateExercises(draft, blockKey, (list) => [...list, exercise]), seq };
}

export function updateExercise(
  draft: DayDraft,
  blockKey: string,
  exerciseKey: string,
  changes: Partial<Pick<ExerciseDraft, ExerciseField>>,
): DayDraft {
  if (!findExercise(draft, blockKey, exerciseKey)) return draft;
  return updateExercises(draft, blockKey, (list) =>
    list.map((exercise) => (exercise.key === exerciseKey ? { ...exercise, ...changes } : exercise)),
  );
}

/** Sube o baja un ejercicio dentro de su bloque (no salta de un bloque a otro). */
export function moveExercise(
  draft: DayDraft,
  blockKey: string,
  exerciseKey: string,
  direction: -1 | 1,
): DayDraft {
  const block = draft.blocks.find(({ key }) => key === blockKey);
  if (!block) return draft;
  const exercises = moveItem(block.exercises, indexOfKey(block.exercises, exerciseKey), direction);
  if (exercises === block.exercises) return draft;
  return updateExercises(draft, blockKey, () => exercises);
}

export function removeExercise(
  draft: DayDraft,
  blockKey: string,
  exerciseKey: string,
): { draft: DayDraft; removed: RemovedExercise | null } {
  const block = draft.blocks.find(({ key }) => key === blockKey);
  const index = block ? indexOfKey(block.exercises, exerciseKey) : -1;
  const exercise = block?.exercises[index];
  if (!exercise) return { draft, removed: null };
  return {
    draft: updateExercises(draft, blockKey, (list) =>
      list.filter((item) => item.key !== exerciseKey),
    ),
    removed: { blockKey, exercise, index },
  };
}

/**
 * «Deshacer» el borrado de un ejercicio: vuelve a su bloque y su posición. Si ya volvió, no cambia
 * nada; si su bloque ya no está (también se borró) o llegó al tope, no se puede.
 */
export function restoreExercise(
  draft: DayDraft,
  { blockKey, exercise, index }: RemovedExercise,
): Restore {
  const block = draft.blocks.find(({ key }) => key === blockKey);
  if (block && indexOfKey(block.exercises, exercise.key) >= 0) return { draft, restored: true };
  if (!block || !canAddExercise(block)) return { draft, restored: false };
  const next = updateExercises(draft, blockKey, (list) => insertAt(list, index, exercise));
  return { draft: { ...next, seq: Math.max(draft.seq, keyNumber(exercise.key)) }, restored: true };
}

// ---------------------------------------------------------------------------------------------
// Videos de un ejercicio

const VIDEO_ID = /^[A-Z]{3}-[A-Z]{3}-\d{3}$/;

/** `" box-gol-001 "` → `"BOX-GOL-001"`, como la API. */
export const normalizeVideoId = (raw: string) => raw.trim().toUpperCase();

/** Tiene la forma de un ID de la biblioteca (`BOX-GOL-001`, planeación §7.2). */
export const isVideoIdFormat = (id: string) => VIDEO_ID.test(id) && !id.endsWith("-000");

/** `missing`: el ejercicio ya no está (se borró mientras se escribía el ID). */
export type AddVideoProblem = "format" | "duplicate" | "limit" | "missing";

/**
 * Por qué no se puede adjuntar ese ID al ejercicio: no tiene la forma `BOX-GOL-001`, ya estaba o el
 * ejercicio ya tiene 10. `null` si se puede. Que el video exista lo dice la API al guardar.
 */
export function videoProblem(
  exercise: Pick<ExerciseDraft, "videoIds">,
  rawId: string,
): Exclude<AddVideoProblem, "missing"> | null {
  const id = normalizeVideoId(rawId);
  if (!isVideoIdFormat(id)) return "format";
  if (exercise.videoIds.includes(id)) return "duplicate";
  if (exercise.videoIds.length >= MAX_VIDEOS_PER_EXERCISE) return "limit";
  return null;
}

/**
 * Adjunta un video al ejercicio. Devuelve el borrador sin cambios y el motivo si el ID no tiene la
 * forma `BOX-GOL-001`, si ya estaba o si el ejercicio ya tiene 10. Que el video exista lo dice la
 * API al guardar (`UNKNOWN_VIDEO_IDS`).
 */
export function addVideo(
  draft: DayDraft,
  blockKey: string,
  exerciseKey: string,
  rawId: string,
): { draft: DayDraft; problem: AddVideoProblem | null } {
  const id = normalizeVideoId(rawId);
  const exercise = findExercise(draft, blockKey, exerciseKey);
  if (!exercise) return { draft, problem: "missing" };
  const problem = videoProblem(exercise, id);
  if (problem) return { draft, problem };
  return {
    draft: updateExercises(draft, blockKey, (list) =>
      list.map((item) =>
        item.key === exerciseKey ? { ...item, videoIds: [...item.videoIds, id] } : item,
      ),
    ),
    problem: null,
  };
}

export function removeVideo(
  draft: DayDraft,
  blockKey: string,
  exerciseKey: string,
  videoId: string,
): DayDraft {
  if (!findExercise(draft, blockKey, exerciseKey)?.videoIds.includes(videoId)) return draft;
  return updateExercises(draft, blockKey, (list) =>
    list.map((item) =>
      item.key === exerciseKey
        ? { ...item, videoIds: item.videoIds.filter((id) => id !== videoId) }
        : item,
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Guardar

const nullable = (text: string) => text.trim() || null;

/** El cuerpo del `PUT`: textos recortados y vacíos como `null`, videos ordenados por ID. */
export function toContent(draft: DayDraft): DayContent {
  return {
    title: draft.title.trim(),
    durationMin: Number(draft.durationMin.trim()),
    blocks: draft.blocks.map((block) => ({
      type: block.type,
      title: nullable(block.title),
      exercises: block.exercises.map((exercise) => ({
        name: exercise.name.trim(),
        sets: nullable(exercise.sets),
        repsOrTime: nullable(exercise.repsOrTime),
        rest: nullable(exercise.rest),
        notes: nullable(exercise.notes),
        videoIds: [...exercise.videoIds].sort(),
      })),
    })),
  };
}

/**
 * Hay cambios sin guardar respecto del día guardado. Se compara lo que se mandaría, así que un
 * espacio de más o reordenar los videos de un ejercicio (la API los guarda por ID) no cuenta.
 */
export function isDirty(draft: DayDraft, saved: Pick<Day, "title" | "durationMin" | "blocks">) {
  // La duración se compara como texto: un campo vacío (o con letras) no es el 0 guardado.
  if (draft.durationMin.trim() !== String(saved.durationMin)) return true;
  return JSON.stringify(toContent(draft)) !== JSON.stringify(toContent(toDraft(saved)));
}

// ---------------------------------------------------------------------------------------------
// Validación antes de guardar (las mismas reglas de la API)

export type ExerciseIssues = Partial<Record<ExerciseField | "videos", string>>;
export type BlockIssues = { title?: string; exercises?: string };

export type DayIssues = {
  title?: string;
  durationMin?: string;
  blocks?: string;
  /** Por `key` de bloque. */
  block: Record<string, BlockIssues>;
  /** Por `key` de ejercicio. */
  exercise: Record<string, ExerciseIssues>;
};

/** Largo en caracteres, como la API (un emoji cuenta 1, no 2 como en `length`). */
const charCount = (text: string) => [...text.trim()].length;

const tooLong = (text: string, max: number) =>
  charCount(text) > max ? `Máximo ${max} caracteres.` : undefined;

const compact = <T extends object>(issues: T): T | null =>
  Object.values(issues).some(Boolean)
    ? (Object.fromEntries(Object.entries(issues).filter(([, value]) => value)) as T)
    : null;

function exerciseIssues(exercise: ExerciseDraft): ExerciseIssues | null {
  const name = exercise.name.trim();
  return compact<ExerciseIssues>({
    name: !name ? "Escribe el nombre del ejercicio." : tooLong(name, MAX_EXERCISE_NAME),
    sets: tooLong(exercise.sets, MAX_SHORT_FIELD),
    repsOrTime: tooLong(exercise.repsOrTime, MAX_SHORT_FIELD),
    rest: tooLong(exercise.rest, MAX_SHORT_FIELD),
    notes: tooLong(exercise.notes, MAX_NOTES),
    videos:
      exercise.videoIds.length > MAX_VIDEOS_PER_EXERCISE
        ? `Máximo ${MAX_VIDEOS_PER_EXERCISE} videos por ejercicio.`
        : undefined,
  });
}

function durationIssue(raw: string): string | undefined {
  const text = raw.trim();
  if (!text) return "Escribe la duración en minutos.";
  if (!/^\d+$/.test(text) || Number(text) > MAX_DURATION_MIN) {
    return `Un número de minutos entre 0 y ${MAX_DURATION_MIN}.`;
  }
  return undefined;
}

/** Qué hay que corregir antes de guardar, por campo y por elemento. Vacío si se puede guardar. */
export function validateDraft(draft: DayDraft): DayIssues {
  const title = draft.title.trim();
  const issues: DayIssues = {
    title: !title ? "Escribe el título del día." : tooLong(title, MAX_DAY_TITLE),
    durationMin: durationIssue(draft.durationMin),
    blocks: draft.blocks.length > MAX_BLOCKS ? `Máximo ${MAX_BLOCKS} bloques por día.` : undefined,
    block: {},
    exercise: {},
  };
  for (const block of draft.blocks) {
    const found = compact<BlockIssues>({
      title: tooLong(block.title, MAX_BLOCK_TITLE),
      exercises:
        block.exercises.length > MAX_EXERCISES_PER_BLOCK
          ? `Máximo ${MAX_EXERCISES_PER_BLOCK} ejercicios por bloque.`
          : undefined,
    });
    if (found) issues.block[block.key] = found;
    for (const exercise of block.exercises) {
      const exerciseFound = exerciseIssues(exercise);
      if (exerciseFound) issues.exercise[exercise.key] = exerciseFound;
    }
  }
  return issues;
}

export function hasIssues(issues: DayIssues): boolean {
  return Boolean(
    issues.title ||
    issues.durationMin ||
    issues.blocks ||
    Object.keys(issues.block).length ||
    Object.keys(issues.exercise).length,
  );
}

/**
 * Marca los ejercicios que usan videos que la API no encontró (`UNKNOWN_VIDEO_IDS`, los IDs ya
 * normalizados). Se suma a lo que ya tenía cada ejercicio.
 */
export function withUnknownVideos(
  issues: DayIssues,
  draft: DayDraft,
  unknownIds: readonly string[],
): DayIssues {
  const unknown = new Set(unknownIds.map(normalizeVideoId));
  if (unknown.size === 0) return issues;
  const exercise = { ...issues.exercise };
  for (const block of draft.blocks) {
    for (const item of block.exercises) {
      const missing = item.videoIds.filter((id) => unknown.has(normalizeVideoId(id)));
      if (missing.length === 0) continue;
      exercise[item.key] = {
        ...exercise[item.key],
        videos: `${missing.length === 1 ? "Este video no existe" : "Estos videos no existen"} en la biblioteca: ${missing.join(", ")}.`,
      };
    }
  }
  return { ...issues, exercise };
}

/** El primer problema en el orden de la pantalla (para desplazarse hasta él, UX.md). */
export type IssueTarget =
  | { kind: "day"; field: "title" | "durationMin" | "blocks" }
  | { kind: "block"; key: string }
  | { kind: "exercise"; key: string; field: keyof ExerciseIssues };

const EXERCISE_FIELDS: (keyof ExerciseIssues)[] = [
  "name",
  "sets",
  "repsOrTime",
  "rest",
  "notes",
  "videos",
];

export function firstIssue(issues: DayIssues, draft: DayDraft): IssueTarget | null {
  if (issues.title) return { kind: "day", field: "title" };
  if (issues.durationMin) return { kind: "day", field: "durationMin" };
  if (issues.blocks) return { kind: "day", field: "blocks" };
  for (const block of draft.blocks) {
    if (issues.block[block.key]) return { kind: "block", key: block.key };
    for (const exercise of block.exercises) {
      const found = issues.exercise[exercise.key];
      const field = found && EXERCISE_FIELDS.find((name) => found[name]);
      if (field) return { kind: "exercise", key: exercise.key, field };
    }
  }
  return null;
}

/** El día no se puede guardar así: `issues` dice qué corregir (lo lanza `saveDay`). */
export class InvalidDayError extends AppError {
  constructor(readonly issues: DayIssues) {
    // Sin texto para la persona: cada problema ya trae su mensaje junto al campo.
    super("INVALID_DAY", 422);
    this.name = "InvalidDayError";
  }
}
