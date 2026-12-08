"use client";

import { ChevronDown, ChevronUp, Copy, LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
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
import { dayPath } from "./paths";
import { TreeButton } from "./tree-button";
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
                  level={level}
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
        <TreeButton
          id={addWeekId(level.id)}
          variant="outline"
          busy={edits.busy}
          disabled={full}
          onClick={() => void addWeek().catch(() => undefined)}
          aria-describedby={full ? `${level.id}-tope` : undefined}
        >
          <PendingIcon pending={edits.isPending(addKey)} icon={Plus} />
          Agregar semana
        </TreeButton>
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
  level,
  plan,
  edits,
  canCopy,
  onCopy,
}: {
  week: Week;
  level: Level;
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
              href={dayPath(plan.id, day.id)}
              edits={edits}
            />
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <TreeButton
          id={addDayId(week.id)}
          variant="outline"
          className="max-sm:w-full"
          busy={edits.busy}
          disabled={full}
          aria-label={`Agregar día a la semana ${week.number}`}
          onClick={() =>
            void edits
              .run({ key: addKey, run: (repo) => repo.addDay(week.id) })
              .catch(() => undefined)
          }
        >
          <PendingIcon pending={edits.isPending(addKey)} icon={Plus} />
          Agregar día
        </TreeButton>
        <TreeButton
          variant="ghost"
          busy={edits.busy}
          disabled={!canCopy}
          aria-label={`Duplicar semana ${week.number}`}
          onClick={onCopy}
        >
          <PendingIcon pending={edits.isPending(copyKey)} icon={Copy} />
          Duplicar semana
        </TreeButton>
        <span className="ml-auto">
          <ConfirmDelete
            label={`Borrar la semana ${week.number}`}
            title={`¿Borrar la semana ${week.number}?`}
            description={
              week.days.length === 0
                ? "Las semanas siguientes se renumeran. No se puede deshacer."
                : `Se borra con ${week.days.length === 1 ? "su día" : `sus ${week.days.length} días`} y todo su contenido, y las semanas siguientes se renumeran. No se puede deshacer.`
            }
            action="Borrar semana"
            busy={edits.busy}
            pending={edits.isPending(removeKey)}
            error={edits.errorFor(removeKey)}
            onReset={() => edits.reset(removeKey)}
            focusAfterDelete={() => document.getElementById(addWeekId(level.id))}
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
  href,
  edits,
}: {
  day: Day;
  week: Week;
  isFirst: boolean;
  isLast: boolean;
  isSample: boolean;
  href: string;
  edits: TreeEdits;
}) {
  const moveKey = `day:${day.id}:move`;
  const copyKey = `day:${day.id}:copy`;
  const removeKey = `day:${day.id}:remove`;
  const up = useRef<HTMLButtonElement>(null);
  const down = useRef<HTMLButtonElement>(null);

  // El día se mueve con su fila (key = id) y el botón conserva el foco. Si llegó al borde, ese
  // botón se apaga y el foco pasa a la otra flecha.
  function move(direction: "up" | "down") {
    const number = direction === "up" ? day.number - 1 : day.number + 1;
    const [same, other] = direction === "up" ? [up, down] : [down, up];
    edits
      .run({ key: moveKey, run: (repo) => repo.updateDay(day.id, { number }) })
      .then(() =>
        setTimeout(() => {
          if (same.current?.disabled) other.current?.focus();
        }),
      )
      .catch(() => undefined);
  }

  return (
    <li className="border-border flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* El título abre el editor del día (TF-37); el resumen va dentro para que el área sea grande. */}
          <Link
            href={href}
            className="focus-visible:ring-ring flex min-h-11 flex-col justify-center gap-0.5 rounded-md hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            <span className="font-medium break-words">{day.title}</span>
            <span className="text-muted-foreground text-sm">
              Día {day.number} · {daySummary(day)}
            </span>
          </Link>
          {isSample ? <Badge variant="outline">Día de ejemplo</Badge> : null}
        </div>
        <div className="-ml-2 flex items-center md:ml-0">
          <TreeButton
            ref={up}
            variant="ghost"
            size="icon"
            aria-label={`Mover el día ${day.number} arriba`}
            busy={edits.busy}
            disabled={isFirst}
            onClick={() => move("up")}
          >
            <ChevronUp aria-hidden />
          </TreeButton>
          <TreeButton
            ref={down}
            variant="ghost"
            size="icon"
            aria-label={`Mover el día ${day.number} abajo`}
            busy={edits.busy}
            disabled={isLast}
            onClick={() => move("down")}
          >
            <ChevronDown aria-hidden />
          </TreeButton>
          <TreeButton
            variant="ghost"
            size="icon"
            aria-label={`Duplicar el día ${day.number}`}
            busy={edits.busy}
            disabled={!canAddDay(week)}
            onClick={() =>
              void edits
                .run({ key: copyKey, run: (repo) => repo.addDay(week.id, day.id) })
                .catch(() => undefined)
            }
          >
            <PendingIcon pending={edits.isPending(copyKey)} icon={Copy} />
          </TreeButton>
          <ConfirmDelete
            label={`Borrar el día ${day.number}`}
            title={`¿Borrar el día ${day.number} de la semana ${week.number}?`}
            description={`«${day.title}» se borra con todo su contenido y los días siguientes se renumeran.${isSample ? " Es el día de ejemplo del plan: la página del deporte deja de mostrarlo." : ""} No se puede deshacer.`}
            action="Borrar día"
            busy={edits.busy}
            pending={edits.isPending(removeKey)}
            error={edits.errorFor(removeKey)}
            onReset={() => edits.reset(removeKey)}
            focusAfterDelete={() => document.getElementById(addDayId(week.id))}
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

const addWeekId = (levelId: string) => `agregar-semana-${levelId}`;
const addDayId = (weekId: string) => `agregar-dia-${weekId}`;

function PendingIcon({ pending, icon: Icon }: { pending: boolean; icon: typeof Plus }) {
  return pending ? (
    <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
  ) : (
    <Icon aria-hidden />
  );
}
