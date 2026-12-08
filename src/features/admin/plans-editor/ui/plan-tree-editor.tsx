"use client";

import { ChevronDown, ChevronUp, Copy, LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";

import {
  canAddDay,
  canAddWeek,
  daySummary,
  LEVEL_LABEL,
  levelSummary,
  MAX_DAYS_PER_WEEK,
  MAX_WEEKS_PER_LEVEL,
  weekSummary,
  type Day,
  type Level,
  type PlanTree,
  type Week,
} from "../domain/plan-tree";

import { ConfirmDelete } from "./confirm-delete";
import { useTreeEdits, type TreeEdits } from "./use-tree-edits";

// `AccordionContent` viene con la tipografía de la FAQ: aquí, alto automático (el contenido crece al
// agregar semanas o días sin volver a abrir) y sin márgenes entre párrafos.
const CONTENT_CLASS = "h-auto pb-4 [&_p:not(:last-child)]:mb-0";

/**
 * Árbol del plan (spec `PlanTree`, TF-35): nivel → semana → día como `Accordion` anidado. Agregar,
 * duplicar y borrar semanas y días, y mover los días con ↑↓ (sin arrastrar, UX.md). Cada edición
 * se guarda al instante en la API y el árbol se pinta con su respuesta.
 */
export function PlanTreeEditor({ plan }: { plan: PlanTree }) {
  const edits = useTreeEdits(plan.id);

  return (
    <Accordion type="multiple" defaultValue={plan.levels.slice(0, 1).map(({ id }) => id)}>
      {plan.levels.map((level) => (
        <AccordionItem key={level.id} value={level.id}>
          <AccordionTrigger className="gap-3 text-base">
            <span className="flex flex-col gap-0.5">
              <span className="text-lg font-medium">{LEVEL_LABEL[level.name]}</span>
              <span className="text-muted-foreground text-sm font-normal">
                {level.weeks.length === 1
                  ? "1 semana cargada"
                  : `${level.weeks.length} semanas cargadas`}
                {" · Público: "}
                {levelSummary(level)}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent className={CONTENT_CLASS}>
            <LevelWeeks level={level} plan={plan} edits={edits} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function LevelWeeks({ level, plan, edits }: { level: Level; plan: PlanTree; edits: TreeEdits }) {
  const [open, setOpen] = useState<string[]>([]);
  const addKey = `level:${level.id}:add-week`;

  async function addWeek(copyFrom?: string) {
    const key = copyFrom ? `week:${copyFrom}:copy` : addKey;
    const tree = await edits.run({ key, run: (repo) => repo.addWeek(level.id, copyFrom) });
    // La semana nueva siempre queda al final: se abre para seguir con ella.
    const added = tree.levels.find(({ id }) => id === level.id)?.weeks.at(-1);
    if (added) setOpen((current) => [...current, added.id]);
  }

  const full = !canAddWeek(level);

  return (
    <div className="flex flex-col gap-4">
      {level.weeks.length === 0 ? (
        <p className="text-muted-foreground">Este nivel todavía no tiene semanas.</p>
      ) : (
        <Accordion
          type="multiple"
          value={open}
          onValueChange={setOpen}
          className="border-border rounded-lg border"
        >
          {level.weeks.map((week) => (
            <AccordionItem key={week.id} value={week.id} className="px-3 md:px-4">
              <AccordionTrigger className="text-base">
                <span>
                  Semana {week.number}
                  <span className="text-muted-foreground font-normal"> · {weekSummary(week)}</span>
                </span>
              </AccordionTrigger>
              <AccordionContent className={CONTENT_CLASS}>
                <WeekContent
                  week={week}
                  plan={plan}
                  edits={edits}
                  canCopy={!full}
                  onCopy={() => addWeek(week.id).catch(() => undefined)}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="outline"
          disabled={edits.busy || full}
          onClick={() => void addWeek().catch(() => undefined)}
          aria-describedby={full ? `${level.id}-tope` : undefined}
        >
          <PendingIcon pending={edits.isPending(addKey)} icon={Plus} />
          Agregar semana
        </Button>
        {full ? (
          <p id={`${level.id}-tope`} className="text-muted-foreground text-sm">
            El nivel ya tiene {MAX_WEEKS_PER_LEVEL} semanas, el máximo.
          </p>
        ) : null}
        <FieldError id={`${level.id}-error`}>{edits.errorFor(addKey)}</FieldError>
      </div>
    </div>
  );
}

function WeekContent({
  week,
  plan,
  edits,
  canCopy,
  onCopy,
}: {
  week: Week;
  plan: PlanTree;
  edits: TreeEdits;
  canCopy: boolean;
  onCopy: () => void;
}) {
  const addKey = `week:${week.id}:add-day`;
  const copyKey = `week:${week.id}:copy`;
  const removeKey = `week:${week.id}:remove`;
  const full = !canAddDay(week);

  return (
    <div className="flex flex-col gap-3">
      {week.days.length === 0 ? (
        <p className="text-muted-foreground">Esta semana todavía no tiene días.</p>
      ) : (
        <ol className="flex flex-col gap-2" aria-label={`Días de la semana ${week.number}`}>
          {week.days.map((day, index) => (
            <DayRow
              key={day.id}
              day={day}
              week={week}
              isFirst={index === 0}
              isLast={index === week.days.length - 1}
              isSample={plan.sampleDayId === day.id}
              edits={edits}
            />
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          className="max-sm:w-full"
          disabled={edits.busy || full}
          aria-label={`Agregar día a la semana ${week.number}`}
          onClick={() =>
            void edits
              .run({ key: addKey, run: (repo) => repo.addDay(week.id) })
              .catch(() => undefined)
          }
        >
          <PendingIcon pending={edits.isPending(addKey)} icon={Plus} />
          Agregar día
        </Button>
        <Button
          variant="ghost"
          disabled={edits.busy || !canCopy}
          aria-label={`Duplicar semana ${week.number}`}
          onClick={onCopy}
        >
          <PendingIcon pending={edits.isPending(copyKey)} icon={Copy} />
          Duplicar semana
        </Button>
        <span className="ml-auto">
          <ConfirmDelete
            label={`Borrar la semana ${week.number}`}
            title={`¿Borrar la semana ${week.number}?`}
            description={
              week.days.length === 0
                ? "Las semanas siguientes se renumeran."
                : `Se borra con ${week.days.length === 1 ? "su día" : `sus ${week.days.length} días`} y todo su contenido, y las semanas siguientes se renumeran. No se puede deshacer.`
            }
            action="Borrar semana"
            disabled={edits.busy}
            pending={edits.isPending(removeKey)}
            error={edits.errorFor(removeKey)}
            onReset={edits.reset}
            onConfirm={() => edits.run({ key: removeKey, run: (repo) => repo.removeWeek(week.id) })}
          />
        </span>
      </div>
      {full ? (
        <p className="text-muted-foreground text-sm">
          La semana ya tiene {MAX_DAYS_PER_WEEK} días, el máximo.
        </p>
      ) : null}
      <FieldError id={`${week.id}-error`}>
        {edits.errorFor(addKey) ?? edits.errorFor(copyKey)}
      </FieldError>
    </div>
  );
}

function DayRow({
  day,
  week,
  isFirst,
  isLast,
  isSample,
  edits,
}: {
  day: Day;
  week: Week;
  isFirst: boolean;
  isLast: boolean;
  isSample: boolean;
  edits: TreeEdits;
}) {
  const moveKey = `day:${day.id}:move`;
  const copyKey = `day:${day.id}:copy`;
  const removeKey = `day:${day.id}:remove`;
  const move = (number: number) =>
    void edits
      .run({ key: moveKey, run: (repo) => repo.updateDay(day.id, { number }) })
      .catch(() => undefined);

  return (
    <li className="border-border flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="font-medium break-words">{day.title}</p>
          <p className="text-muted-foreground text-sm">
            Día {day.number} · {daySummary(day)}
          </p>
          {isSample ? <Badge variant="outline">Día de ejemplo</Badge> : null}
        </div>
        <div className="-ml-2 flex items-center md:ml-0">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover el día ${day.number} arriba`}
            disabled={edits.busy || isFirst}
            onClick={() => move(day.number - 1)}
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Mover el día ${day.number} abajo`}
            disabled={edits.busy || isLast}
            onClick={() => move(day.number + 1)}
          >
            <ChevronDown aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Duplicar el día ${day.number}`}
            disabled={edits.busy || !canAddDay(week)}
            onClick={() =>
              void edits
                .run({ key: copyKey, run: (repo) => repo.addDay(week.id, day.id) })
                .catch(() => undefined)
            }
          >
            <PendingIcon pending={edits.isPending(copyKey)} icon={Copy} />
          </Button>
          <ConfirmDelete
            label={`Borrar el día ${day.number}`}
            title={`¿Borrar el día ${day.number} de la semana ${week.number}?`}
            description={`«${day.title}» se borra con todo su contenido y los días siguientes se renumeran.${isSample ? " Es el día de ejemplo del plan: la página del deporte deja de mostrarlo." : ""} No se puede deshacer.`}
            action="Borrar día"
            disabled={edits.busy}
            pending={edits.isPending(removeKey)}
            error={edits.errorFor(removeKey)}
            onReset={edits.reset}
            onConfirm={() => edits.run({ key: removeKey, run: (repo) => repo.removeDay(day.id) })}
          />
        </div>
      </div>
      <FieldError id={`${day.id}-error`}>
        {edits.errorFor(moveKey) ?? edits.errorFor(copyKey)}
      </FieldError>
    </li>
  );
}

function PendingIcon({ pending, icon: Icon }: { pending: boolean; icon: typeof Plus }) {
  return pending ? (
    <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
  ) : (
    <Icon aria-hidden />
  );
}
