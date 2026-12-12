"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";

import { cn } from "@/shared/lib/utils";
import { Progress } from "@/shared/ui/progress";
import { Skeleton } from "@/shared/ui/skeleton";

import { progressLabel, progressPercent, type PlanProgress } from "../domain/overview";

import { planPath } from "./plan-cards";
import { useOverview } from "./use-overview";

type Row = { slug: string; name: string; progress: PlanProgress };

type PlansProgressProps = {
  /** El plan abierto: va primero y en grande. */
  slug: string;
  name: string;
  /**
   * Avance del plan abierto si es personalizado: el overview no lo trae (solo los estándar), sale
   * de su único nivel. `undefined` mientras carga.
   */
  customProgress?: PlanProgress;
  /** El nivel del personalizado aún carga: esqueleto, para que su barra no aparezca de golpe. */
  customLoading?: boolean;
  className?: string;
};

/**
 * «Tu progreso» (issue #187): el avance del plan abierto y, debajo, el de los demás planes del
 * alumno, con enlace a cada uno. Sale de `GET /me/overview`, el mismo de /mis-planes; al marcar un
 * día se invalida y la barra se actualiza.
 */
export function PlansProgress({
  slug,
  name,
  customProgress,
  customLoading = false,
  className,
}: PlansProgressProps) {
  const overview = useOverview();
  const owned: Row[] = overview.data?.ownedPlans ?? [];
  const current: Row | undefined =
    owned.find((plan) => plan.slug === slug) ??
    (customProgress ? { slug, name, progress: customProgress } : undefined);
  const others = owned.filter((plan) => plan.slug !== slug);

  if ((!current && overview.isPending) || customLoading) {
    return (
      <div role="status" aria-busy aria-label="Cargando tu progreso" className={className}>
        <Skeleton className="h-36 w-full" />
      </div>
    );
  }
  // Sin overview (falló) y sin datos propios: la rutina sigue sirviendo, el avance no es esencial.
  if (!current && others.length === 0) return null;

  return (
    <section
      aria-labelledby="tu-progreso"
      className={cn("bg-card flex flex-col gap-4 rounded-lg border p-4 md:p-5", className)}
    >
      <h2
        id="tu-progreso"
        className="text-muted-foreground text-xs font-semibold tracking-[0.08em] uppercase"
      >
        Tu progreso
      </h2>
      {current && <CurrentPlan row={current} />}
      {others.length > 0 && (
        <div className="flex flex-col gap-1 border-t pt-4">
          <h3 className="text-sm font-semibold">Tus otros planes</h3>
          <ul className="-mx-2 grid grid-cols-2 gap-x-2 xl:grid-cols-1">
            {others.map((row) => (
              <li key={row.slug}>
                <OtherPlan row={row} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function CurrentPlan({ row }: { row: Row }) {
  const percent = progressPercent(row.progress);
  const label = progressLabel(row.progress);
  const finished = row.progress.totalDays > 0 && percent === 100;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-display-3 min-w-0 break-words">{row.name}</p>
        <p className="font-display text-display-3 shrink-0 tabular-nums">{percent} %</p>
      </div>
      <Progress
        value={percent}
        aria-label={`Avance en ${row.name}`}
        aria-valuetext={label}
        className="bg-secondary"
      />
      <p className="text-muted-foreground flex items-center gap-1.5 text-sm tabular-nums">
        {finished && <CircleCheck className="text-success size-4" aria-hidden />}
        {finished ? `¡Completaste los ${row.progress.totalDays} días!` : label}
      </p>
    </div>
  );
}

function OtherPlan({ row }: { row: Row }) {
  const percent = progressPercent(row.progress);
  const label = progressLabel(row.progress);
  return (
    <Link
      href={planPath(row.slug)}
      className="hover:bg-accent focus-visible:ring-ring flex min-h-11 flex-col gap-1.5 rounded-md px-2 py-2 outline-none focus-visible:ring-2"
    >
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium break-words">{row.name}</span>
        <span className="text-muted-foreground shrink-0 tabular-nums">{percent} %</span>
      </span>
      <Progress
        value={percent}
        aria-label={`Avance en ${row.name}`}
        aria-valuetext={label}
        className="bg-secondary h-1.5"
      />
      <span className="text-muted-foreground text-xs tabular-nums">{label}</span>
    </Link>
  );
}
