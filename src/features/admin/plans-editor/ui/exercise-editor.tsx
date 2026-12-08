"use client";

import { ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react";
import { memo, useState, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";

import {
  addVideo,
  removeVideo,
  updateExercise,
  videoProblem,
  type AddVideoProblem,
  type DayDraft,
  type ExerciseDraft,
  type ExerciseField,
  type ExerciseIssues,
} from "../domain/day-draft";

import { fieldId } from "./day-editor-ids";

export type DraftUpdate = (edit: (draft: DayDraft) => DayDraft) => void;

const VIDEO_PROBLEM: Record<Exclude<AddVideoProblem, "missing">, string> = {
  format: "El ID tiene la forma BOX-GOL-001.",
  duplicate: "Ese video ya está en el ejercicio.",
  limit: "Máximo 10 videos por ejercicio.",
};

type ExerciseEditorProps = {
  blockKey: string;
  exercise: ExerciseDraft;
  /** Posición en el bloque (desde 0), para nombrar un ejercicio que aún no tiene nombre. */
  index: number;
  isFirst: boolean;
  isLast: boolean;
  issues: ExerciseIssues | undefined;
  /** Títulos de los videos que el plan ya referencia, para mostrarlos junto al ID. */
  videoTitles: ReadonlyMap<string, string>;
  update: DraftUpdate;
  onMove: (blockKey: string, exerciseKey: string, direction: -1 | 1) => void;
  onRemove: (blockKey: string, exerciseKey: string) => void;
};

/**
 * Un ejercicio del día (spec `ExerciseEditor`): tarjeta con nombre, series, repeticiones o tiempo,
 * descanso, notas y videos. Controles `ghost` de 44 px ↑↓ y borrar (UX.md, sin arrastrar).
 */
export const ExerciseEditor = memo(function ExerciseEditor({
  blockKey,
  exercise,
  index,
  isFirst,
  isLast,
  issues,
  videoTitles,
  update,
  onMove,
  onRemove,
}: ExerciseEditorProps) {
  const label = exercise.name.trim() || `ejercicio ${index + 1}`;
  const set = (field: ExerciseField) => (value: string) =>
    update((draft) => updateExercise(draft, blockKey, exercise.key, { [field]: value }));

  return (
    <li
      className="border-border bg-card flex flex-col gap-3 rounded-lg border p-3"
      aria-label={`Ejercicio ${index + 1}: ${label}`}
    >
      {/* Los controles van en su propia fila: a 360 px el nombre queda a todo el ancho. */}
      <div className="-my-1 -mr-2 flex items-center gap-1">
        <p className="text-muted-foreground flex-1 text-sm font-medium">Ejercicio {index + 1}</p>
        <div className="flex shrink-0">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover «${label}» arriba`}
            disabled={isFirst}
            onClick={() => onMove(blockKey, exercise.key, -1)}
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover «${label}» abajo`}
            disabled={isLast}
            onClick={() => onMove(blockKey, exercise.key, 1)}
          >
            <ChevronDown aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Borrar «${label}»`}
            onClick={() => onRemove(blockKey, exercise.key)}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>
      <TextField
        id={fieldId.exercise(exercise.key, "name")}
        label="Nombre"
        value={exercise.name}
        placeholder="p. ej. Golpe recto al aire"
        error={issues?.name}
        onChange={set("name")}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          id={fieldId.exercise(exercise.key, "sets")}
          label="Series (opcional)"
          value={exercise.sets}
          placeholder="p. ej. 4 rondas"
          error={issues?.sets}
          onChange={set("sets")}
        />
        <TextField
          id={fieldId.exercise(exercise.key, "repsOrTime")}
          label="Repeticiones o tiempo (opcional)"
          value={exercise.repsOrTime}
          placeholder="p. ej. 3 min"
          error={issues?.repsOrTime}
          onChange={set("repsOrTime")}
        />
        <TextField
          id={fieldId.exercise(exercise.key, "rest")}
          label="Descanso (opcional)"
          value={exercise.rest}
          placeholder="p. ej. 1 min"
          error={issues?.rest}
          onChange={set("rest")}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={fieldId.exercise(exercise.key, "notes")}>Notas (opcional)</Label>
        <Textarea
          id={fieldId.exercise(exercise.key, "notes")}
          rows={2}
          value={exercise.notes}
          onChange={(event) => set("notes")(event.target.value)}
          aria-invalid={issues?.notes ? true : undefined}
          aria-describedby={
            issues?.notes ? `${fieldId.exercise(exercise.key, "notes")}-error` : undefined
          }
        />
        <FieldError id={`${fieldId.exercise(exercise.key, "notes")}-error`}>
          {issues?.notes}
        </FieldError>
      </div>

      <ExerciseVideos
        blockKey={blockKey}
        exercise={exercise}
        label={label}
        error={issues?.videos}
        videoTitles={videoTitles}
        update={update}
      />
    </li>
  );
});

function TextField({
  id,
  label,
  value,
  placeholder,
  error,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  error: string | undefined;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** Los videos del ejercicio como fichas (ID y título) y un campo para agregar por ID. */
function ExerciseVideos({
  blockKey,
  exercise,
  label,
  error,
  videoTitles,
  update,
}: {
  blockKey: string;
  exercise: ExerciseDraft;
  label: string;
  error: string | undefined;
  videoTitles: ReadonlyMap<string, string>;
  update: DraftUpdate;
}) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const inputId = fieldId.exercise(exercise.key, "videos");
  const errorId = `${inputId}-error`;
  const shownError = problem ?? error;

  function add() {
    if (!value.trim()) return;
    const found = videoProblem(exercise, value);
    if (found) {
      setProblem(VIDEO_PROBLEM[found]);
      return;
    }
    update((draft) => addVideo(draft, blockKey, exercise.key, value).draft);
    setProblem(null);
    setValue("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add();
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Videos</p>
      {exercise.videoIds.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={`Videos de «${label}»`}>
          {exercise.videoIds.map((id) => {
            const title = videoTitles.get(id);
            return (
              <li
                key={id}
                className="border-border bg-muted/40 flex min-h-11 max-w-full items-center gap-2 rounded-lg border pl-3"
              >
                <span className="flex min-w-0 flex-col py-1 text-sm">
                  <span className="font-mono">{id}</span>
                  {title ? (
                    <span className="text-muted-foreground truncate text-xs">{title}</span>
                  ) : null}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Quitar ${id} de «${label}»`}
                  onClick={() => update((draft) => removeVideo(draft, blockKey, exercise.key, id))}
                >
                  <X aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Sin videos.</p>
      )}
      <div className="flex gap-2">
        <Label htmlFor={inputId} className="sr-only">
          {`ID del video para «${label}»`}
        </Label>
        <Input
          id={inputId}
          className="font-mono uppercase placeholder:normal-case"
          value={value}
          placeholder="BOX-GOL-001"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setValue(event.target.value);
            setProblem(null);
          }}
          onKeyDown={handleKeyDown}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={shownError ? errorId : undefined}
        />
        <Button variant="outline" onClick={add} aria-label={`Agregar video a «${label}»`}>
          <Plus aria-hidden />
          Agregar
        </Button>
      </div>
      <FieldError id={errorId}>{shownError}</FieldError>
    </div>
  );
}
