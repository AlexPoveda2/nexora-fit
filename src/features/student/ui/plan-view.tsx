"use client";

import { ArrowLeft, Clapperboard, ClipboardList } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

import { defaultLevel, LEVEL_LABEL, type MyPlan } from "../domain/plan";

import { LevelRoutine } from "./level-routine";
import { useMyPlan } from "./use-my-plan";
import { isNoAccess, NoAccess } from "./no-access";
import { planPath } from "./plan-cards";

/**
 * /mis-planes/[plan] (planeación §6.2, TF-47): el plan con su selector Básico | Intermedio (los
 * personalizados no lo tienen), las semanas desplegables y la rutina de cada día.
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
      {first === null ? (
        <EmptyState
          icon={ClipboardList}
          title="Tu plan aún no tiene rutina"
          description="Sam está preparándola. Vuelve pronto."
        />
      ) : plan.levels.length === 1 ? (
        // Personalizado (o un plan con un solo nivel): sin pestañas (spec `LevelTabs`).
        <section aria-label="Rutina" className="flex flex-col gap-4">
          <LevelRoutine slug={plan.slug} level={first} />
        </section>
      ) : (
        <Tabs defaultValue={first} className="gap-4">
          <TabsList className="w-full" aria-label="Nivel">
            {plan.levels.map(({ level }) => (
              <TabsTrigger key={level} value={level}>
                {LEVEL_LABEL[level]}
              </TabsTrigger>
            ))}
          </TabsList>
          {plan.levels.map(({ level }) => (
            <TabsContent key={level} value={level}>
              <LevelRoutine slug={plan.slug} level={level} />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </>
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
