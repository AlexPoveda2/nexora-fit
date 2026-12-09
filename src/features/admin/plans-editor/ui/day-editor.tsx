"use client";

import { FileText, LoaderCircle, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AppError, unknownVideoIds } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { useBottomBar } from "@/shared/ui/bottom-bar";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import {
  addBlock,
  blockLabel,
  canAddBlock,
  firstIssue,
  InvalidDayError,
  isDirty,
  MAX_BLOCKS,
  moveBlock,
  moveExercise,
  rebaseDraft,
  removeBlock,
  removeExercise,
  restoreBlock,
  restoreExercise,
  setDayTitle,
  setDuration,
  toDraft,
  validateDraft,
  withUnknownVideos,
  type DayDraft,
  type Restore,
} from "../domain/day-draft";
import { findDay, type Day, type PlanTree, type PlanVideoRef } from "../domain/plan-tree";
import { loadParsedDay, type ParsedDay } from "../domain/routine-import";

import { BlockEditor } from "./block-editor";
import { fieldId, issueFieldId } from "./day-editor-ids";
import type { DraftUpdate, VideoLibrary } from "./exercise-editor";
import { ImportRoutineDialog } from "./import-routine-dialog";
import { LeaveDialog } from "./leave-dialog";
import { useLeaveGuard } from "./use-leave-guard";
import { useSaveDay } from "./use-plans";

/** El aviso de «Deshacer» dura 5 s (UX.md, editor de rutinas). */
const UNDO_MS = 5_000;

type DayEditorProps = { plan: PlanTree; day: Day; weekNumber: number };

/**
 * Editor de un día (spec `DayEditor`, TF-37), pensado primero para el celular. Todo se edita en el
 * navegador con el modelo del dominio (`day-draft`) y se guarda con un solo `PUT`. Con cambios sin
 * guardar aparece la barra «Guardar día» y salir pide confirmación.
 */
export function DayEditor({ plan, day, weekNumber }: DayEditorProps) {
  const [draft, setDraft] = useState<DayDraft>(() => toDraft(day));
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const [submitted, setSubmitted] = useState(false);
  // El borrador con el que falló el último guardado: al editar, el error de la barra se va.
  const [failedDraft, setFailedDraft] = useState<DayDraft | null>(null);
  const [unknownIds, setUnknownIds] = useState<string[]>([]);
  const [focusRequest, setFocusRequest] = useState(0);
  const [importing, setImporting] = useState(false);
  const undoToasts = useRef(new Set<string | number>());
  const save = useSaveDay(plan.id);

  const dirty = isDirty(draft, day);
  const guard = useLeaveGuard(dirty);
  const issues = useMemo(
    () => (submitted ? withUnknownVideos(validateDraft(draft), draft, unknownIds) : null),
    [submitted, draft, unknownIds],
  );
  // Títulos de los videos: los del plan y los que se eligen en el buscador (aún sin guardar).
  const [picked, setPicked] = useState<ReadonlyMap<string, string>>(() => new Map());
  const remember = useCallback(
    (video: PlanVideoRef) => setPicked((current) => new Map(current).set(video.id, video.title)),
    [],
  );
  const library: VideoLibrary = useMemo(
    () => ({
      sport: plan.sport,
      titles: new Map([...plan.videos.map((video) => [video.id, video.title] as const), ...picked]),
      remember,
    }),
    [plan.sport, plan.videos, picked, remember],
  );

  // Después de un intento fallido, el foco y la pantalla van al primer problema (UX.md).
  useEffect(() => {
    if (focusRequest === 0) return;
    const target = firstIssue(
      withUnknownVideos(validateDraft(draftRef.current), draftRef.current, unknownIds),
      draftRef.current,
    );
    if (!target) return;
    const element = document.getElementById(issueFieldId(target));
    element?.scrollIntoView({ block: "center" });
    element?.focus({ preventScroll: true });
    // Solo cuando se pide (al guardar), no en cada tecla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  const update: DraftUpdate = useCallback((edit) => setDraft((current) => edit(current)), []);

  const offerUndo = useCallback(
    (message: string, restore: (current: DayDraft) => Restore, failure: string) => {
      const id = toast(message, {
        duration: UNDO_MS,
        action: {
          label: "Deshacer",
          onClick: () => {
            const result = restore(draftRef.current);
            if (result.restored) setDraft(result.draft);
            else toast.error(failure);
          },
        },
        onDismiss: () => undoToasts.current.delete(id),
        onAutoClose: () => undoToasts.current.delete(id),
      });
      undoToasts.current.add(id);
    },
    [],
  );

  const onMoveBlock = useCallback(
    (blockKey: string, direction: -1 | 1) => update((d) => moveBlock(d, blockKey, direction)),
    [update],
  );
  const onMoveExercise = useCallback(
    (blockKey: string, exerciseKey: string, direction: -1 | 1) =>
      update((d) => moveExercise(d, blockKey, exerciseKey, direction)),
    [update],
  );
  // Borrar no pide confirmación: se ofrece «Deshacer» durante 5 s (UX.md).
  const onRemoveBlock = useCallback(
    (blockKey: string) => {
      const { draft: next, removed } = removeBlock(draftRef.current, blockKey);
      if (!removed) return;
      setDraft(next);
      offerUndo(
        `Bloque «${blockLabel(removed.block)}» borrado`,
        (current) => restoreBlock(current, removed),
        `No se pudo deshacer: el día ya tiene ${MAX_BLOCKS} bloques.`,
      );
    },
    [offerUndo],
  );
  const onRemoveExercise = useCallback(
    (blockKey: string, exerciseKey: string) => {
      const { draft: next, removed } = removeExercise(draftRef.current, blockKey, exerciseKey);
      if (!removed) return;
      setDraft(next);
      offerUndo(
        `Ejercicio «${removed.exercise.name.trim() || "sin nombre"}» borrado`,
        (current) => restoreExercise(current, removed),
        "No se pudo deshacer: su bloque ya no está o llegó al máximo de ejercicios.",
      );
    },
    [offerUndo],
  );

  // Cargar una rutina importada reemplaza el borrador sin guardar; se puede deshacer 5 s (UX.md).
  const onLoadImported = useCallback(
    (parsed: ParsedDay) => {
      const before = draftRef.current;
      const loaded = loadParsedDay(before, parsed);
      setDraft(loaded);
      // Los «Deshacer» de antes eran del contenido reemplazado: ya no aplican.
      undoToasts.current.forEach((id) => toast.dismiss(id));
      undoToasts.current.clear();
      offerUndo(
        "Rutina cargada. Revísala y toca «Guardar día».",
        // Solo si no se editó después; el contador sigue para no repetir ninguna key.
        (current) =>
          current === loaded
            ? { draft: { ...before, seq: current.seq }, restored: true }
            : { draft: current, restored: false },
        "No se pudo deshacer: ya editaste la rutina cargada.",
      );
    },
    [offerUndo],
  );

  function handleSave() {
    const sent = draft;
    setSubmitted(true);
    setUnknownIds([]);
    setFailedDraft(null);
    save.mutate(
      { dayId: day.id, draft: sent },
      {
        onSuccess: (tree) => {
          toast.success("Día guardado");
          // Si se siguió editando mientras se guardaba, eso se queda (y la barra sigue). Si no,
          // el borrador pasa a lo guardado con las mismas keys.
          if (draftRef.current !== sent) return;
          const saved = findDay(tree, day.id)?.day;
          if (saved) setDraft(rebaseDraft(sent, saved));
          setSubmitted(false);
          undoToasts.current.forEach((id) => toast.dismiss(id));
          undoToasts.current.clear();
        },
        onError: (error) => {
          setFailedDraft(sent);
          const ids = unknownVideoIds(error);
          if (ids.length > 0) setUnknownIds(ids);
          if (error instanceof InvalidDayError || ids.length > 0) {
            setFocusRequest((n) => n + 1);
          }
        },
      },
    );
  }

  const saveError =
    save.isError && failedDraft === draft && !(save.error instanceof InvalidDayError)
      ? saveErrorMessage(save.error)
      : null;

  return (
    <div className={dirty ? "pb-20" : undefined}>
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <Field
            id={fieldId.dayTitle}
            label="Título del día"
            value={draft.title}
            error={issues?.title}
            onChange={(value) => update((d) => setDayTitle(d, value))}
          />
          <Field
            id={fieldId.duration}
            label="Duración (min)"
            value={draft.durationMin}
            error={issues?.durationMin}
            inputMode="numeric"
            onChange={(value) => update((d) => setDuration(d, value))}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={fieldId.blocks} tabIndex={-1} className="text-xl font-medium">
              Bloques
            </h2>
            <Button variant="outline" className="max-sm:w-full" onClick={() => setImporting(true)}>
              <FileText aria-hidden />
              Importar desde texto
            </Button>
          </div>
          <FieldError id={`${fieldId.blocks}-error`}>{issues?.blocks}</FieldError>
          {draft.blocks.length === 0 ? (
            <p className="text-muted-foreground">
              Sin bloques: es un día de descanso. Agrega uno para armar la rutina.
            </p>
          ) : (
            draft.blocks.map((block, index) => (
              <BlockEditor
                key={block.key}
                block={block}
                index={index}
                isFirst={index === 0}
                isLast={index === draft.blocks.length - 1}
                issues={issues?.block[block.key]}
                exerciseIssues={issues?.exercise}
                library={library}
                update={update}
                onMove={onMoveBlock}
                onRemove={onRemoveBlock}
                onMoveExercise={onMoveExercise}
                onRemoveExercise={onRemoveExercise}
              />
            ))
          )}
          <div className="flex flex-col items-start gap-1">
            <Button
              variant="outline"
              className="max-sm:w-full"
              disabled={!canAddBlock(draft)}
              onClick={() => update(addBlock)}
            >
              <Plus aria-hidden />
              Agregar bloque
            </Button>
            {canAddBlock(draft) ? null : (
              <p className="text-muted-foreground text-sm">
                El día ya tiene {MAX_BLOCKS} bloques, el máximo.
              </p>
            )}
          </div>
        </div>
      </div>

      {dirty ? <SaveBar pending={save.isPending} error={saveError} onSave={handleSave} /> : null}

      <ImportRoutineDialog
        open={importing}
        onOpenChange={setImporting}
        at={{ week: weekNumber, number: day.number }}
        onLoad={onLoadImported}
      />

      <LeaveDialog guard={guard} description="Los cambios de este día se pierden si sales ahora." />
    </div>
  );
}

/** `UNKNOWN_VIDEO_IDS` también se marca en cada ejercicio; aquí va el resumen. */
function saveErrorMessage(error: unknown): string {
  if (error instanceof AppError && error.code === "UNKNOWN_VIDEO_IDS") {
    return `${errorMessage(error)} Quítalos o corrígelos en los ejercicios marcados.`;
  }
  return errorMessage(error);
}

function Field({
  id,
  label,
  value,
  error,
  inputMode,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error: string | undefined;
  inputMode?: "numeric";
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/**
 * Barra fija «Cambios sin guardar» + «Guardar día» (VISUAL.md: 64 px + área segura, `z-30`). En
 * celular va encima de la navegación inferior del panel; desde `lg`, al pie, junto a la barra
 * lateral.
 */
function SaveBar({
  pending,
  error,
  onSave,
}: {
  pending: boolean;
  error: string | null;
  onSave: () => void;
}) {
  const ref = useBottomBar<HTMLDivElement>();
  return (
    <div
      ref={ref}
      role="region"
      aria-label="Cambios sin guardar"
      className="bg-background/95 border-border px-safe fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t backdrop-blur lg:bottom-0 lg:left-60 lg:pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 lg:px-8">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Cambios sin guardar</p>
          <FieldError id="guardar-dia-error">{error}</FieldError>
        </div>
        <Button onClick={onSave} disabled={pending}>
          {pending ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Guardando…
            </>
          ) : (
            "Guardar día"
          )}
        </Button>
      </div>
    </div>
  );
}
