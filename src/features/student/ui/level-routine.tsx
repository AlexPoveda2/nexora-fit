"use client";

import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { VideoModal, type ModalVideo } from "@/features/player";
import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  firstPendingDay,
  locateDay,
  type DayInWeek,
  type Exercise,
  type ExerciseVideo,
  type LevelName,
} from "../domain/plan";

import { DayRoutine } from "./day-routine";
import { isNoAccess, NoAccess } from "./no-access";
import { usePlanLevel } from "./use-my-plan";
import { WeekDayNav } from "./week-day-nav";

type Playing = { video: ModalVideo; exercise: string };

// Columnas de la vista del plan (plan-view.tsx): navegación a la izquierda y el día al centro.
// La navegación queda fija al bajar, con su propio scroll si las semanas no caben en la pantalla.
const NAV_COLUMN =
  "flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:p-1 xl:row-span-1";
const DAY_COLUMN = "flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-2 xl:row-start-1";

type LevelRoutineProps = {
  slug: string;
  level: LevelName;
  /** Selector de nivel: va arriba de las semanas, en la columna izquierda. */
  levelPicker?: ReactNode;
};

/**
 * Un nivel del plan (issue #187): a la izquierda el selector de nivel y las semanas con sus días;
 * al centro, el día elegido con «Anterior» y «Siguiente». Se abre el primer día sin completar.
 * La estructura no cambia entre cargando, error y datos: el selector no se desmonta al cambiar de
 * nivel y el foco del teclado se queda en él.
 */
export function LevelRoutine({ slug, level, levelPicker }: LevelRoutineProps) {
  const query = usePlanLevel(slug, level);
  // El día elegido es de un nivel: al cambiar de nivel vuelve al primer pendiente del nuevo.
  const [selected, setSelected] = useState<{ level: LevelName; id: string | null } | null>(null);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Sin acceso, aunque el nivel siga en caché (venció con la página abierta): no se muestra la
  // rutina vieja, que ya no se puede marcar.
  const noAccess = isNoAccess(query.error);
  const data = noAccess ? undefined : query.data;

  // El día de entrada se fija al llegar los datos del nivel (estado derivado durante el render):
  // al marcarlo completado no salta solo al siguiente.
  if (data && selected?.level !== level) {
    setSelected({ level, id: firstPendingDay(data)?.day.id ?? null });
  }
  const selectedId = selected?.level === level ? selected.id : null;
  // Si el día elegido ya no está (Sam lo borró), se vuelve al de entrada.
  const located = data
    ? (selectedId && locateDay(data, selectedId)) ||
      locateDay(data, firstPendingDay(data)?.day.id ?? "")
    : null;

  const select = (dayId: string) => setSelected({ level, id: dayId });
  // «Anterior» y «Siguiente» llevan el foco al título del día nuevo (y la vista a él).
  const goTo = (target: DayInWeek) => {
    select(target.day.id);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    });
  };
  const play = (video: ExerciseVideo, exercise: Exercise) =>
    setPlaying({ video, exercise: exercise.name });

  let day: ReactNode;
  if (noAccess) {
    day = <NoAccess slug={slug} level={level} heading="h2" />;
  } else if (data && located) {
    const { current, previous, next } = located;
    day = (
      <>
        <DayRoutine
          slug={slug}
          level={level}
          week={current.week}
          day={current.day}
          onPlay={play}
          headingRef={headingRef}
        />
        <DayPager
          previous={previous}
          next={next}
          // Con el día hecho, «Siguiente» pasa a ser la acción principal.
          nextIsPrimary={current.day.completedAt !== null}
          onGo={goTo}
        />
      </>
    );
  } else if (data) {
    day =
      data.weeks.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Aún no hay semanas"
          description="Sam está preparando este nivel. Vuelve pronto."
        />
      ) : (
        <EmptyState
          icon={CalendarDays}
          title="Aún no hay días"
          description="Sam está preparando las rutinas de este nivel. Vuelve pronto."
        />
      );
  } else if (query.isFetching || query.isPending || isSessionEnded(query.error)) {
    day = <LevelSkeleton />;
  } else {
    day = <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <>
      <div className={NAV_COLUMN} data-nav-column>
        {levelPicker}
        {data && data.weeks.length > 0 && (
          // `key`: al cambiar de nivel, la fila vuelve a mostrar la semana del día de entrada.
          <WeekDayNav
            key={level}
            weeks={data.weeks}
            selectedId={located?.current.day.id ?? ""}
            onSelect={select}
          />
        )}
      </div>
      <div className={DAY_COLUMN}>{day}</div>
      <VideoModal
        video={playing?.video ?? null}
        description={playing?.exercise}
        onClose={() => setPlaying(null)}
      />
    </>
  );
}

function DayPager({
  previous,
  next,
  nextIsPrimary,
  onGo,
}: {
  previous: DayInWeek | null;
  next: DayInWeek | null;
  nextIsPrimary: boolean;
  onGo: (target: DayInWeek) => void;
}) {
  if (!previous && !next) return null;
  const label = ({ week, day }: DayInWeek) => `Semana ${week} · Día ${day.number}`;
  return (
    <nav aria-label="Otros días" className="grid grid-cols-2 gap-3">
      {previous ? (
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-11 flex-col items-start gap-0.5 py-2 text-left whitespace-normal"
          onClick={() => onGo(previous)}
        >
          <span className="text-muted-foreground flex items-center gap-1 text-xs font-normal">
            <ArrowLeft className="size-3.5" aria-hidden />
            Anterior
          </span>
          <span>{label(previous)}</span>
        </Button>
      ) : (
        <span />
      )}
      {next && (
        <Button
          type="button"
          variant={nextIsPrimary ? "default" : "outline"}
          className="col-start-2 h-auto min-h-11 flex-col items-end gap-0.5 py-2 text-right whitespace-normal"
          onClick={() => onGo(next)}
        >
          <span className="flex items-center gap-1 text-xs font-normal opacity-80">
            Siguiente
            <ArrowRight className="size-3.5" aria-hidden />
          </span>
          <span>{label(next)}</span>
        </Button>
      )}
    </nav>
  );
}

function LevelSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy aria-label="Cargando la rutina">
      <Skeleton className="h-10 w-2/3" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-20 w-full" />
      ))}
    </div>
  );
}
