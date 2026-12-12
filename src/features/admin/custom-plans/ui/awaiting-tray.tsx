"use client";

import { Hourglass } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { daysWaiting, LONG_WAIT_DAYS, waitingLabel, type CustomPlan } from "../domain/custom-plan";

import { AuthorizeAccessButton } from "./authorize-access-button";
import { customPlanPath } from "./paths";
import { useAwaitingCustomPlans } from "./use-custom-plans";

/**
 * Bandeja «Por autorizar» (politicas.md `ADM-5`, `PER-8`), arriba de /admin/personalizados: los
 * planes pagados que esperan a Sam, del que más lleva esperando al que menos, con el alumno, los
 * días esperando (en `warning` desde los 5, cuando les llega el recordatorio) y «Autorizar acceso».
 * Tarjetas en una columna también en escritorio: son pocas y el botón queda a mano en el celular.
 */
export function AwaitingTray() {
  const awaiting = useAwaitingCustomPlans();
  // Mientras carga, el título ya está: el enlace del inicio (`#por-autorizar`) llega a la sección.
  const loading = awaiting.data === undefined && !awaiting.isError;

  return (
    <section
      id="por-autorizar"
      aria-labelledby="por-autorizar-titulo"
      className="flex scroll-mt-20 flex-col gap-3"
    >
      <h2 id="por-autorizar-titulo" className="flex items-center gap-2 text-xl font-medium">
        <Hourglass className="text-warning size-5" aria-hidden />
        Por autorizar
        {awaiting.data && awaiting.data.length > 0 ? (
          <Badge variant="warning">{awaiting.data.length}</Badge>
        ) : null}
      </h2>
      {loading ? (
        <Skeleton
          className="h-28 w-full"
          aria-busy
          aria-label="Cargando los planes por autorizar"
        />
      ) : awaiting.data === undefined ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="text-danger">{errorMessage(awaiting.error)}</span>
          <Button
            type="button"
            variant="link"
            className="h-11 px-0 underline"
            onClick={() => void awaiting.refetch()}
          >
            Reintentar
          </Button>
        </div>
      ) : awaiting.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No hay planes pagados esperando. Cuando un alumno pague, aparece aquí.
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            Pagados y esperando la rutina. El mes de cada alumno empieza cuando autorizas.
          </p>
          <ul className="flex flex-col gap-3">
            {awaiting.data.map((plan) => (
              <li key={plan.id}>
                <AwaitingCard plan={plan} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function AwaitingCard({ plan }: { plan: CustomPlan }) {
  const days = plan.awaitingSince ? daysWaiting(plan.awaitingSince, Date.now()) : null;
  const long = days !== null && days >= LONG_WAIT_DAYS;
  return (
    <article
      aria-labelledby={`autorizar-${plan.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between",
        long ? "border-warning" : "border-border",
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <Link
          id={`autorizar-${plan.id}`}
          href={customPlanPath(plan.id)}
          className="font-medium break-words underline-offset-4 hover:underline"
        >
          {plan.name}
        </Link>
        <p className="text-muted-foreground text-sm break-all">
          {plan.student ? `${plan.student.name} · ${plan.student.publicId}` : "Alumno borrado"}
        </p>
        {days !== null ? (
          <Badge variant={long ? "warning" : "neutral"} className="w-fit">
            {waitingLabel(days)}
          </Badge>
        ) : null}
      </div>
      <AuthorizeAccessButton plan={plan} className="w-full sm:w-auto" />
    </article>
  );
}
