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
  day: Day;
  onPlay: (video: ExerciseVideo, exercise: Exercise) => void;
};

/**
 * Un día de la rutina (spec `DayRoutine`): «Día 1 · Guardia y recto», «50 min» y sus bloques con
 * su lista de ejercicios. Un día sin bloques es de descanso. Al final, el botón de día completado.
 */
export function DayRoutine({ slug, level, day, onPlay }: DayRoutineProps) {
  const headingId = `dia-${day.id}`;
  return (
    <article
      aria-labelledby={headingId}
      className="bg-card flex flex-col gap-4 rounded-lg border p-4"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h4 id={headingId} className="text-lg font-semibold break-words">
          {dayLabel(day)}
        </h4>
        {day.durationMin > 0 && (
          <p className="text-muted-foreground text-sm tabular-nums">{day.durationMin} min</p>
        )}
      </header>
      {day.blocks.length === 0 ? (
        <p className="text-muted-foreground text-sm">Día de descanso.</p>
      ) : (
        day.blocks.map((block, index) => (
          <section key={index} className="flex flex-col">
            <h5 className="text-xl font-semibold break-words">{blockTitle(block)}</h5>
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
