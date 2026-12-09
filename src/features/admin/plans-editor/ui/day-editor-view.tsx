"use client";

import { FileQuestion } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { findDay, LEVEL_LABEL } from "../domain/plan-tree";

import { BackLink } from "./back-link";
import { DayEditor } from "./day-editor";
import { PLANS_PATH, planPath } from "./paths";
import { usePlan } from "./use-plans";

/**
 * /admin/planes/[id]/dias/[diaId] (TF-37): el editor de un día a pantalla completa. El día sale
 * del árbol del plan (no hay un `GET` del día), que ya suele estar en caché desde el árbol.
 */
export function DayEditorView({ planId, dayId }: { planId: string; dayId: string }) {
  const plan = usePlan(planId);
  const location = plan.data ? findDay(plan.data, dayId) : null;

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={plan.data ? planPath(planId) : PLANS_PATH}>
        {plan.data ? plan.data.name : "Planes"}
      </BackLink>
      {plan.data ? (
        location ? (
          <div className="flex max-w-3xl flex-col gap-6">
            <header className="flex flex-col gap-1">
              <p className="text-muted-foreground text-sm">
                {LEVEL_LABEL[location.level.name]} · Semana {location.week.number} · Día{" "}
                {location.day.number}
              </p>
              <h1 className="font-display text-display-2 tracking-[0.01em] break-words">
                {location.day.title}
              </h1>
            </header>
            {/* key: si cambia el día, el borrador arranca de nuevo. */}
            <DayEditor
              key={location.day.id}
              plan={plan.data}
              day={location.day}
              weekNumber={location.week.number}
            />
          </div>
        ) : (
          <EmptyState
            icon={FileQuestion}
            title="Este día ya no existe"
            description="Puede que lo hayan borrado."
            action={
              <Button asChild variant="outline">
                <Link href={planPath(planId)}>Volver al plan</Link>
              </Button>
            }
          />
        )
      ) : plan.isPending ? (
        <div className="flex max-w-3xl flex-col gap-4" aria-busy aria-label="Cargando el día">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : plan.error instanceof AppError &&
        (plan.error.code === "NOT_FOUND" || plan.error.code === "VALIDATION_ERROR") ? (
        <EmptyState
          icon={FileQuestion}
          title="Este plan no existe"
          action={
            <Button asChild variant="outline">
              <Link href={PLANS_PATH}>Ver los planes</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
      )}
    </div>
  );
}
