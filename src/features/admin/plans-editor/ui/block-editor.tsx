"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { memo } from "react";

import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";

import {
  addExercise,
  BLOCK_TYPE_LABEL,
  BLOCK_TYPES,
  blockLabel,
  canAddExercise,
  MAX_EXERCISES_PER_BLOCK,
  updateBlock,
  type BlockDraft,
  type BlockIssues,
  type ExerciseIssues,
} from "../domain/day-draft";
import type { BlockType } from "../domain/plan-tree";

import { fieldId } from "./day-editor-ids";
import { ExerciseEditor, type DraftUpdate } from "./exercise-editor";

type BlockEditorProps = {
  block: BlockDraft;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  issues: BlockIssues | undefined;
  exerciseIssues: Record<string, ExerciseIssues> | undefined;
  videoTitles: ReadonlyMap<string, string>;
  update: DraftUpdate;
  onMove: (blockKey: string, direction: -1 | 1) => void;
  onRemove: (blockKey: string) => void;
  onMoveExercise: (blockKey: string, exerciseKey: string, direction: -1 | 1) => void;
  onRemoveExercise: (blockKey: string, exerciseKey: string) => void;
};

/** Un bloque del día (calentamiento, principal…): tipo, título opcional y sus ejercicios. */
export const BlockEditor = memo(function BlockEditor({
  block,
  index,
  isFirst,
  isLast,
  issues,
  exerciseIssues,
  videoTitles,
  update,
  onMove,
  onRemove,
  onMoveExercise,
  onRemoveExercise,
}: BlockEditorProps) {
  const label = blockLabel(block);
  const typeId = `bloque-${block.key}-tipo`;
  const titleId = fieldId.blockTitle(block.key);
  const titleError = issues?.title ?? issues?.exercises;
  const headingId = `bloque-${block.key}-nombre`;

  return (
    <section
      aria-labelledby={headingId}
      className="border-border flex flex-col gap-4 rounded-lg border p-3 md:p-4"
    >
      <div className="flex items-center gap-1">
        <h3 id={headingId} className="flex-1 text-lg font-medium break-words">
          <span className="text-muted-foreground font-normal">Bloque {index + 1} · </span>
          {label}
        </h3>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Mover el bloque «${label}» arriba`}
          disabled={isFirst}
          onClick={() => onMove(block.key, -1)}
        >
          <ChevronUp aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Mover el bloque «${label}» abajo`}
          disabled={isLast}
          onClick={() => onMove(block.key, 1)}
        >
          <ChevronDown aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Borrar el bloque «${label}»`}
          onClick={() => onRemove(block.key)}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={typeId}>Tipo</Label>
          <Select
            value={block.type}
            onValueChange={(type) =>
              update((draft) => updateBlock(draft, block.key, { type: type as BlockType }))
            }
          >
            <SelectTrigger id={typeId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BLOCK_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {BLOCK_TYPE_LABEL[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={titleId}>Título (opcional)</Label>
          <Input
            id={titleId}
            value={block.title}
            placeholder={BLOCK_TYPE_LABEL[block.type]}
            onChange={(event) =>
              update((draft) => updateBlock(draft, block.key, { title: event.target.value }))
            }
            aria-invalid={issues?.title ? true : undefined}
            aria-describedby={titleError ? `${titleId}-error` : undefined}
          />
        </div>
      </div>
      <FieldError id={`${titleId}-error`}>{titleError}</FieldError>

      {block.exercises.length === 0 ? (
        <p className="text-muted-foreground text-sm">Este bloque todavía no tiene ejercicios.</p>
      ) : (
        <ol className="flex flex-col gap-3" aria-label={`Ejercicios de «${label}»`}>
          {block.exercises.map((exercise, exerciseIndex) => (
            <ExerciseEditor
              key={exercise.key}
              blockKey={block.key}
              exercise={exercise}
              index={exerciseIndex}
              isFirst={exerciseIndex === 0}
              isLast={exerciseIndex === block.exercises.length - 1}
              issues={exerciseIssues?.[exercise.key]}
              videoTitles={videoTitles}
              update={update}
              onMove={onMoveExercise}
              onRemove={onRemoveExercise}
            />
          ))}
        </ol>
      )}

      <div className="flex flex-col items-start gap-1">
        <Button
          variant="outline"
          className="max-sm:w-full"
          disabled={!canAddExercise(block)}
          aria-label={`Agregar ejercicio a «${label}»`}
          onClick={() => update((draft) => addExercise(draft, block.key))}
        >
          <Plus aria-hidden />
          Agregar ejercicio
        </Button>
        {canAddExercise(block) ? null : (
          <p className="text-muted-foreground text-sm">
            El bloque ya tiene {MAX_EXERCISES_PER_BLOCK} ejercicios, el máximo.
          </p>
        )}
      </div>
    </section>
  );
});
