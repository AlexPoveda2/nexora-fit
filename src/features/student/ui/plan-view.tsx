"use client";

import { ArrowLeft, Clapperboard, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  defaultLevel,
  LEVEL_LABEL,
  levelProgress,
  levelSummaryText,
  type LevelName,
  type LevelSummary,
  type MyPlan,
} from "../domain/plan";

import { LevelRoutine } from "./level-routine";
import { PlansProgress } from "./plans-progress";
import { useMyPlan, usePlanLevel } from "./use-my-plan";
import { isNoAccess, NoAccess } from "./no-access";
import { planPath } from "./plan-cards";

/**
 * /mis-planes/[plan] (planeación §6.2, TF-47; issue #187): el plan con su selector Básico |
 * Intermedio (los personalizados no lo tienen) y las semanas a la izquierda, el día elegido al
 * centro y, a la derecha, el avance de este plan y de los demás del alumno.
 */
export function PlanView({ slug }: { slug: string }) {
  const plan = useMyPlan(slug);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <BackLink />
      {isNoAccess(plan.error) ? (
        // Antes que los datos: si el acceso venció con la página abierta, el encabezado en caché
        // no sigue a la vista. Y antes que el esqueleto: un refetch en segundo plano no lo tapa.
        <NoAccess slug={slug} />
      ) : plan.data ? (
        <PlanContent plan={plan.data} />
      ) : plan.isFetching || plan.isPending || isSessionEnded(plan.error) ? (
        <PlanSkeleton />
      ) : (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href={STUDENT_HOME_PATH}
      className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 w-fit items-center gap-1 px-1 text-sm"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Mis planes
    </Link>
  );
}

function PlanContent({ plan }: { plan: MyPlan }) {
  const first = defaultLevel(plan);
  const [level, setLevel] = useState<LevelName | null>(first);
  // Mismo query que LevelRoutine (sin otra petición): el avance de un personalizado sale de su
  // único nivel, porque el overview solo trae el de los planes estándar. Solo en personalizados.
  const customLevel = usePlanLevel(plan.slug, "custom", { enabled: plan.custom });
  const customProgress =
    plan.custom && customLevel.data ? toPlanProgress(levelProgress(customLevel.data)) : undefined;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <h1 className="font-display text-display-2 tracking-[0.01em] break-words">{plan.name}</h1>
        <Link
          href={`${planPath(plan.slug)}/tecnicas`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Clapperboard aria-hidden />
          Técnicas
        </Link>
      </div>
      {/* Escritorio ancho: navegación | día | progreso. Mediano: el progreso arriba del día.
          Celular: progreso, navegación y el día. */}
      {/* Sin separación vertical en la grilla de escritorio: si el progreso no se muestra (falló el
          overview), su fila queda en 0 sin dejar un hueco arriba del día. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-0 xl:grid-cols-[14rem_minmax(0,1fr)_17rem]">
        <PlansProgress
          slug={plan.slug}
          name={plan.name}
          customProgress={customProgress}
          customLoading={plan.custom && customLevel.isPending}
          className="lg:col-start-2 lg:row-start-1 lg:mb-6 xl:sticky xl:top-24 xl:col-start-3 xl:mb-0"
        />
        {first === null || level === null ? (
          <div className="lg:col-span-2 lg:col-start-1 lg:row-start-2 xl:row-start-1">
            <EmptyState
              icon={ClipboardList}
              title="Tu plan aún no tiene rutina"
              description="Sam está preparándola. Vuelve pronto."
            />
          </div>
        ) : (
          <LevelRoutine
            slug={plan.slug}
            level={level}
            levelPicker={
              // Personalizado (o un plan con un solo nivel): sin selector (spec `LevelTabs`).
              plan.levels.length > 1 ? (
                <LevelPicker levels={plan.levels} value={level} onChange={setLevel} />
              ) : undefined
            }
          />
        )}
      </div>
    </>
  );
}

const toPlanProgress = ({ completed, total }: { completed: number; total: number }) => ({
  completedDays: completed,
  totalDays: total,
});

/**
 * Básico | Intermedio (spec `LevelTabs`, issue #187): en celular, dos botones lado a lado; en
 * escritorio, uno debajo del otro arriba de las semanas, con su resumen («4 sem · 3 días/sem»).
 */
function LevelPicker({
  levels,
  value,
  onChange,
}: {
  levels: LevelSummary[];
  value: LevelName;
  onChange: (level: LevelName) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Nivel"
      className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1 lg:grid-cols-1"
    >
      {levels.map((summary) => {
        const selected = summary.level === value;
        const detail = levelSummaryText(summary);
        return (
          <button
            key={summary.level}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(summary.level)}
            className={cn(
              "focus-visible:ring-ring flex min-h-11 flex-col items-center justify-center rounded-md px-3 py-1.5 text-sm outline-none focus-visible:ring-2 lg:items-start",
              selected
                ? "bg-background text-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {LEVEL_LABEL[summary.level]}
            {detail && <span className="text-xs font-normal opacity-80">{detail}</span>}
          </button>
        );
      })}
    </div>
  );
}

function PlanSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-busy aria-label="Cargando tu plan">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-11 w-full" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full" />
      ))}
    </div>
  );
}
