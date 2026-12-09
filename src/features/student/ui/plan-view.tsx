"use client";

import { ArrowLeft, ClipboardList, Lock } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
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
import { useOverview } from "./use-overview";

/**
 * /mis-planes/[plan] (planeación §6.2, TF-47): el plan con su selector Básico | Intermedio (los
 * personalizados no lo tienen), las semanas desplegables y la rutina de cada día.
 */
export function PlanView({ slug }: { slug: string }) {
  const plan = useMyPlan(slug);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <BackLink />
      {plan.data ? (
        <PlanContent plan={plan.data} />
      ) : plan.isFetching || plan.isPending || isSessionEnded(plan.error) ? (
        <PlanSkeleton />
      ) : isNoAccess(plan.error) ? (
        <NoAccess slug={slug} />
      ) : (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
      )}
    </div>
  );
}

/** 403 `NO_ACCESS`: no lo compró, venció o no existe (la API no distingue, a propósito). */
function isNoAccess(error: unknown): boolean {
  return error instanceof AppError && error.code === "NO_ACCESS";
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
      <h1 className="font-display text-display-2 tracking-[0.01em] break-words">{plan.name}</h1>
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

/**
 * Sin acceso: si el plan se vende (está en «Desbloquea más planes» de /mis-planes), «Desbloquear»
 * lleva a su checkout; si no (personalizado ajeno, slug que no existe), al catálogo.
 */
function NoAccess({ slug }: { slug: string }) {
  const overview = useOverview();
  const locked = overview.data?.lockedPlans.find((plan) => plan.slug === slug);
  const href = locked?.unlock
    ? `/checkout/${encodeURIComponent(locked.unlock.productSlug)}`
    : "/#deportes";
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Lock className="text-muted-foreground size-6" aria-hidden />
      <h1 className="text-xl font-medium">No tienes acceso a este plan</h1>
      {overview.isPending ? (
        // Hasta saber si se vende, ni texto ni botón: un clic temprano iría al catálogo y no al
        // checkout.
        <Skeleton className="mt-2 h-11 w-36" />
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            {locked
              ? `Desbloquea ${locked.name} para ver sus semanas y rutinas.`
              : "Tu acceso venció o este plan no está en tu cuenta."}
          </p>
          <Link href={href} className={buttonVariants({ variant: "cta", className: "mt-2" })}>
            Desbloquear
          </Link>
        </>
      )}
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
