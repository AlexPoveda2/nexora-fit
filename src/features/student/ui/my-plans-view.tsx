"use client";

import { Dumbbell } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { firstName, hasNoPlans, ownedPlanKey, type Overview } from "../domain/overview";

import { DirectAccessCard } from "./direct-access-card";
import { CustomPlanBanner, LockedPlanCard, PlanCard, UpgradeCard } from "./plan-cards";
import { useOverview } from "./use-overview";

// Rejilla de «Mis planes» (VISUAL.md): 1 columna en celular, 2 desde `sm` y 3 desde `lg`.
const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

/**
 * /mis-planes (planeación §6.1, TF-42): saludo, plan personalizado arriba de todo, planes
 * comprados con su avance, la tarjeta del acceso directo y los planes por desbloquear en gris.
 */
export function MyPlansView() {
  const overview = useOverview();

  return (
    <div className="flex flex-col gap-8 md:gap-12">
      {overview.data ? (
        <OverviewContent overview={overview.data} />
      ) : overview.isFetching || overview.isPending || isSessionEnded(overview.error) ? (
        // Con la sesión vencida, el 401 global ya está llevando a /acceder: no se pinta un error.
        // Al reintentar vuelve el esqueleto: se ve que algo pasa y no se puede pulsar dos veces.
        <OverviewSkeleton />
      ) : (
        <>
          <Heading />
          <ErrorState
            message={errorMessage(overview.error)}
            onRetry={() => void overview.refetch()}
          />
        </>
      )}
    </div>
  );
}

function Heading({ name }: { name?: string }) {
  const greeting = name ? firstName(name) : "";
  return (
    <div className="flex flex-col gap-1">
      {greeting && <p className="text-muted-foreground text-lg">Hola, {greeting}</p>}
      <h1 className="font-display text-display-2 tracking-[0.01em]">Mis planes</h1>
    </div>
  );
}

function OverviewContent({ overview }: { overview: Overview }) {
  const { customPlans, ownedPlans, lockedPlans, packUpgrade, directAccess } = overview;
  return (
    <>
      <Heading name={overview.student.name} />
      {customPlans.length > 0 && (
        <section aria-labelledby="personalizado" className="flex flex-col gap-4">
          <h2 id="personalizado" className="sr-only">
            Tu plan personalizado
          </h2>
          <ul className="flex flex-col gap-4">
            {customPlans.map((plan) => (
              <li key={plan.slug}>
                <CustomPlanBanner plan={plan} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasNoPlans(overview) ? (
        <EmptyState
          icon={Dumbbell}
          title="Aún no tienes planes"
          description="Cuando compres uno, aparece aquí para que entrenes."
          action={
            <Link href="/#deportes" className={buttonVariants({ variant: "outline" })}>
              Ver planes
            </Link>
          }
        />
      ) : (
        ownedPlans.length > 0 && (
          <section aria-labelledby="tus-planes" className="flex flex-col gap-4">
            <h2 id="tus-planes" className="text-xl font-semibold">
              Tus planes
            </h2>
            <ul className={GRID}>
              {ownedPlans.map((plan) => (
                <li key={ownedPlanKey(plan)}>
                  <PlanCard plan={plan} />
                </li>
              ))}
            </ul>
          </section>
        )
      )}
      {directAccess && <DirectAccessCard status={directAccess} />}
      {packUpgrade && <UpgradeCard upgrade={packUpgrade} hasPlans={ownedPlans.length > 0} />}
      {lockedPlans.length > 0 && (
        <section aria-labelledby="mas-planes" className="flex flex-col gap-4">
          <h2 id="mas-planes" className="text-xl font-semibold">
            Desbloquea más planes
          </h2>
          <ul className={GRID}>
            {lockedPlans.map((plan) => (
              <li key={plan.slug}>
                <LockedPlanCard plan={plan} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-8" role="status" aria-busy aria-label="Cargando tus planes">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-10 w-48" />
      </div>
      <ul className={GRID}>
        {Array.from({ length: 3 }, (_, index) => (
          <li key={index}>
            <Skeleton className="h-52 w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
