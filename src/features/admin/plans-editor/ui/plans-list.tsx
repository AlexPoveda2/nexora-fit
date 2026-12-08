"use client";

import { ChevronRight, ListChecks } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { Badge } from "@/shared/ui/badge";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import type { PlanSummary } from "../domain/plan-tree";

import { planPath } from "./paths";
import { usePlans } from "./use-plans";

/** /admin/planes (TF-35): los planes estándar y los personalizados; cada uno abre su editor. */
export function PlansList() {
  const plans = usePlans();

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      {/* En celular, el título ya está en la barra superior de AdminShell. */}
      <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">Planes</h1>
      {plans.data === undefined ? (
        plans.isError ? (
          <ErrorState message={errorMessage(plans.error)} onRetry={() => void plans.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : plans.data.length === 0 ? (
        <EmptyState icon={ListChecks} title="Todavía no hay planes" />
      ) : (
        <>
          <PlanGroup title="Planes estándar" plans={plans.data.filter((plan) => !plan.isCustom)} />
          <PlanGroup
            title="Personalizados"
            plans={plans.data.filter((plan) => plan.isCustom)}
            empty="Ningún plan personalizado todavía."
          />
        </>
      )}
    </div>
  );
}

function PlanGroup({
  title,
  plans,
  empty,
}: {
  title: string;
  plans: PlanSummary[];
  empty?: string;
}) {
  if (plans.length === 0 && !empty) return null;
  const id = `planes-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-xl font-medium">
        {title}
      </h2>
      {plans.length === 0 ? (
        <p className="text-muted-foreground text-sm">{empty}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <li key={plan.id}>
              <Link
                href={planPath(plan.id)}
                className="border-border hover:bg-muted/50 flex min-h-11 items-center gap-3 rounded-lg border p-4 transition-colors"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="font-medium break-words">{plan.name}</p>
                  <p className="text-muted-foreground font-mono text-xs">
                    {plan.sport} · {plan.slug}
                  </p>
                </div>
                {plan.published ? null : <Badge variant="outline">Sin publicar</Badge>}
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ListSkeleton() {
  return (
    <div
      className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"
      aria-busy
      aria-label="Cargando planes"
    >
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}
