"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import {
  hasChanges,
  InvalidPlanFormError,
  levelChanges,
  MAX_LEVEL_OUTCOME,
  MAX_MINUTES_PER_SESSION,
  toLevelDraft,
  validateLevel,
  type LevelDraft,
} from "../domain/plan-public";
import {
  LEVEL_LABEL,
  MAX_DAYS_PER_WEEK,
  MAX_WEEKS_PER_LEVEL,
  type Level,
  type PlanTree,
} from "../domain/plan-tree";

import { useSaveLevelSummary } from "./use-plans";

const FIELDS: { field: keyof LevelDraft; label: string; max?: number }[] = [
  { field: "weeksCount", label: "Semanas", max: MAX_WEEKS_PER_LEVEL },
  { field: "daysPerWeek", label: "Días por semana", max: MAX_DAYS_PER_WEEK },
  { field: "minutesPerSession", label: "Minutos por sesión", max: MAX_MINUTES_PER_SESSION },
];

/**
 * Resumen público de un nivel («4 semanas · 3 días · 50 min» y el logro). Lo escribe el admin: no
 * se calcula de las semanas cargadas, así un plan se puede publicar antes de transcribirlo todo.
 */
export function LevelSummaryForm({
  plan,
  level,
  onDirtyChange,
}: {
  plan: PlanTree;
  level: Level;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState<LevelDraft>(() => toLevelDraft(level));
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  // Igual que los datos del plan: si el nivel cambia por otro lado y aquí no había cambios, se
  // pone al día.
  const shownLevel = useRef(level);
  useEffect(() => {
    if (shownLevel.current === level) return;
    const draftNow = draftRef.current;
    const clean =
      Object.keys(validateLevel(draftNow)).length === 0 &&
      !hasChanges(levelChanges(draftNow, shownLevel.current));
    if (clean) setDraft(toLevelDraft(level));
    shownLevel.current = level;
  }, [level]);
  const [submitted, setSubmitted] = useState(false);
  const [failedDraft, setFailedDraft] = useState<LevelDraft | null>(null);
  const save = useSaveLevelSummary(plan);

  const issues = submitted ? validateLevel(draft) : {};
  // Con un número inválido «cambió» (no se puede comparar): cuenta como cambio sin guardar.
  const dirty =
    Object.keys(validateLevel(draft)).length > 0 || hasChanges(levelChanges(draft, level));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const name = LEVEL_LABEL[level.name];
  const id = (field: keyof LevelDraft) => `nivel-${level.id}-${field}`;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const sent = draft;
    setSubmitted(true);
    setFailedDraft(null);
    save.mutate(
      { level, draft: sent },
      {
        onSuccess: (tree) => {
          const saved = tree.levels.find(({ id: levelId }) => levelId === level.id);
          if (saved && draftRef.current === sent) {
            setDraft(toLevelDraft(saved));
            setSubmitted(false);
          }
          toast.success(`Nivel ${name} guardado`);
        },
        onError: (error) => {
          setFailedDraft(sent);
          if (!(error instanceof InvalidPlanFormError)) return;
          const first = (Object.keys(sent) as (keyof LevelDraft)[]).find(
            (field) => (error.issues as Partial<Record<keyof LevelDraft, string>>)[field],
          );
          if (first) document.getElementById(id(first))?.focus();
        },
      },
    );
  }

  const saveError =
    save.isError && failedDraft === draft && !(save.error instanceof InvalidPlanFormError)
      ? errorMessage(save.error)
      : null;

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby={`nivel-${level.id}-titulo`}
      className="border-border flex flex-col gap-4 rounded-lg border p-3 md:p-4"
    >
      <div className="flex flex-col gap-0.5">
        <h3 id={`nivel-${level.id}-titulo`} className="text-lg font-medium">
          {name}
        </h3>
        <p className="text-muted-foreground text-sm">
          {level.weeks.length === 1
            ? "1 semana cargada en «Rutinas»."
            : `${level.weeks.length} semanas cargadas en «Rutinas».`}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {FIELDS.map(({ field, label, max }) => (
          <div key={field} className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={id(field)}>{label}</Label>
            <Input
              id={id(field)}
              inputMode="numeric"
              value={draft[field]}
              onChange={(event) => setDraft((d) => ({ ...d, [field]: event.target.value }))}
              aria-invalid={issues[field] ? true : undefined}
              aria-describedby={issues[field] ? `${id(field)}-error` : `${id(field)}-ayuda`}
            />
            <p id={`${id(field)}-ayuda`} className="sr-only">
              De 0 a {max}.
            </p>
            <FieldError id={`${id(field)}-error`}>{issues[field]}</FieldError>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("outcome")}>Logro (opcional)</Label>
        <Input
          id={id("outcome")}
          value={draft.outcome}
          placeholder="p. ej. Dominas los fundamentos."
          onChange={(event) => setDraft((d) => ({ ...d, outcome: event.target.value }))}
          aria-invalid={issues.outcome ? true : undefined}
          aria-describedby={issues.outcome ? `${id("outcome")}-error` : undefined}
        />
        <p className="text-muted-foreground text-sm">
          Qué logra quien termina el nivel. Hasta {MAX_LEVEL_OUTCOME} caracteres.
        </p>
        <FieldError id={`${id("outcome")}-error`}>{issues.outcome}</FieldError>
      </div>
      <div className="flex flex-col items-start gap-2">
        <Button type="submit" variant="outline" disabled={save.isPending || !dirty}>
          {save.isPending ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Guardando…
            </>
          ) : (
            `Guardar nivel ${name}`
          )}
        </Button>
        <FieldError id={`nivel-${level.id}-error`}>{saveError}</FieldError>
      </div>
    </form>
  );
}
