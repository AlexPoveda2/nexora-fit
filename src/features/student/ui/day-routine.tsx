import type { Ref } from "react";

import {
  blockTitle,
  dayLabel,
  type Day,
  type Exercise,
  type ExerciseVideo,
  type LevelName,
} from "../domain/plan";

import { DayCompletionButton } from "./day-completion-button";
import { ExerciseRow } from "./exercise-row";

type DayRoutineProps = {
  slug: string;
  level: LevelName;
  /** Número de la semana del día: va arriba del título («Semana 2»). */
  week: number;
  day: Day;
  onPlay: (video: ExerciseVideo, exercise: Exercise) => void;
  /** El título (h2), para llevarle el foco al cambiar de día con «Anterior» o «Siguiente». */
  headingRef?: Ref<HTMLHeadingElement>;
};

/**
 * Un día de la rutina (spec `DayRoutine`): «Semana 2», «Día 1 · Guardia y recto», «50 min» y sus
 * bloques con su lista de ejercicios. Un día sin bloques es de descanso. Al final, el botón de día
 * completado. En la vista del plan (issue #187) es el único día a la vista: h2, bloques en h3.
 */
export function DayRoutine({ slug, level, week, day, onPlay, headingRef }: DayRoutineProps) {
  const headingId = `dia-${day.id}`;
  return (
    <article
      aria-labelledby={headingId}
      className="bg-card flex flex-col gap-5 rounded-lg border p-4 md:p-6"
    >
      <header className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs font-semibold tracking-[0.08em] uppercase">
          Semana {week}
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-display-3 break-words outline-none"
          >
            {dayLabel(day)}
          </h2>
          {day.durationMin > 0 && (
            <p className="text-muted-foreground text-sm tabular-nums">{day.durationMin} min</p>
          )}
        </div>
      </header>
      {day.blocks.length === 0 ? (
        <p className="text-muted-foreground text-sm">Día de descanso.</p>
      ) : (
        day.blocks.map((block, index) => (
          <section key={index} className="flex flex-col">
            <h3 className="text-xl font-semibold break-words">{blockTitle(block)}</h3>
            <ul className="divide-border divide-y">
              {block.exercises.map((exercise, position) => (
                <li key={position}>
                  <ExerciseRow exercise={exercise} onPlay={onPlay} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <DayCompletionButton slug={slug} level={level} day={day} />
    </article>
  );
}
