"use client";

import { CalendarDays } from "lucide-react";
import { useState } from "react";

import { VideoModal, type ModalVideo } from "@/features/player";
import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  firstOpenWeek,
  weekProgress,
  weekProgressLabel,
  type Exercise,
  type ExerciseVideo,
  type LevelName,
  type PlanLevel,
} from "../domain/plan";

import { DayRoutine } from "./day-routine";
import { isNoAccess, NoAccess } from "./no-access";
import { usePlanLevel } from "./use-my-plan";

type Playing = { video: ModalVideo; exercise: string };

/** Las semanas de un nivel con sus días y el reproductor de los videos de la rutina. */
export function LevelRoutine({ slug, level }: { slug: string; level: LevelName }) {
  const query = usePlanLevel(slug, level);

  // Sin acceso al nivel con el plan en caché (venció con la página abierta): lo mismo que el plan.
  if (isNoAccess(query.error)) return <NoAccess slug={slug} heading="h2" />;
  if (query.data) return <Weeks slug={slug} levelName={level} level={query.data} />;
  if (query.isFetching || query.isPending || isSessionEnded(query.error)) return <WeeksSkeleton />;
  return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
}

// `slug` y `levelName` son los de la clave de la consulta (los de la URL), no los que repite la
// respuesta: el día completado actualiza esa clave.
function Weeks({
  slug,
  levelName,
  level,
}: {
  slug: string;
  levelName: LevelName;
  level: PlanLevel;
}) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const open = firstOpenWeek(level.weeks);

  if (open === null) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="Aún no hay semanas"
        description="Sam está preparando este nivel. Vuelve pronto."
      />
    );
  }

  const play = (video: ExerciseVideo, exercise: Exercise) =>
    setPlaying({ video, exercise: exercise.name });

  return (
    <>
      {/* h1 plan → h2 → h3 semana (el Header del Accordion) → h4 día → h5 bloque. */}
      <h2 className="sr-only">Semanas</h2>
      {/* Varias abiertas a la vez: el alumno puede mirar la semana anterior sin perder la actual. */}
      <Accordion type="multiple" defaultValue={[String(open)]}>
        {level.weeks.map((week) => {
          const progress = weekProgress(week);
          return (
            <AccordionItem key={week.number} value={String(week.number)}>
              <AccordionTrigger className="gap-3 text-base hover:no-underline">
                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-lg font-semibold">Semana {week.number}</span>
                  <span className="text-muted-foreground text-sm font-normal tabular-nums">
                    {weekProgressLabel(progress)}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-4 [&_p:not(:last-child)]:mb-0">
                {week.days.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Esta semana aún no tiene días.</p>
                ) : (
                  <ul className="flex flex-col gap-4">
                    {week.days.map((day) => (
                      <li key={day.id}>
                        <DayRoutine slug={slug} level={levelName} day={day} onPlay={play} />
                      </li>
                    ))}
                  </ul>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
      <VideoModal
        video={playing?.video ?? null}
        description={playing?.exercise}
        onClose={() => setPlaying(null)}
      />
    </>
  );
}

function WeeksSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy aria-label="Cargando las semanas">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full" />
      ))}
    </div>
  );
}
