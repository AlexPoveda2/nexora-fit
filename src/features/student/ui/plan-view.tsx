"use client";

import { ArrowLeft, Clapperboard, ClipboardList, Lock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  isPurchaseLevel,
  levelParam,
  purchaseLevelLabel,
  type PurchaseLevel,
} from "@/shared/domain/purchase-levels";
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
import { checkoutPath, planProductSlug } from "../domain/overview";

import { LevelRoutine } from "./level-routine";
import { PlansProgress } from "./plans-progress";
import { useMyPlan, usePlanLevel } from "./use-my-plan";
import { isNoAccess, NoAccess } from "./no-access";
import { LevelUpLink, planPath } from "./plan-cards";
import { useOverview } from "./use-overview";

/**
 * /mis-planes/[plan] (planeación §6.2, TF-47; issue #187): el plan con su selector Básico |
 * Intermedio (los personalizados no lo tienen) y las semanas a la izquierda, el día elegido al
 * centro y, a la derecha, el avance de este plan y de los demás del alumno.
 *
 * Solo trae los niveles que el alumno compró (politicas.md `NIV-1`). `initialLevel` (`?nivel=`,
 * desde la tarjeta de ese nivel en «Mis planes») abre ese nivel; si no lo tiene, se abre el que
 * tiene y se ofrece comprar el otro.
 */
export function PlanView({
  slug,
  initialLevel = null,
}: {
  slug: string;
  initialLevel?: PurchaseLevel | null;
}) {
  const plan = useMyPlan(slug);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <BackLink />
      {isNoAccess(plan.error) ? (
        // Antes que los datos: si el acceso venció con la página abierta, el encabezado en caché
        // no sigue a la vista. Y antes que el esqueleto: un refetch en segundo plano no lo tapa.
        <NoAccess slug={slug} />
      ) : plan.data ? (
        <PlanContent plan={plan.data} initialLevel={initialLevel} />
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

/** Deja el nivel abierto en `?nivel=`, sin navegar: al recargar se abre el mismo. */
function rememberLevel(level: LevelName) {
  if (!isPurchaseLevel(level)) return;
  const url = new URL(window.location.href);
  url.searchParams.set("nivel", levelParam(level));
  window.history.replaceState(window.history.state, "", url);
}

function PlanContent({ plan, initialLevel }: { plan: MyPlan; initialLevel: PurchaseLevel | null }) {
  const owns = (wanted: LevelName | null) =>
    wanted !== null && plan.levels.some((summary) => summary.level === wanted);
  const first = owns(initialLevel) ? initialLevel : defaultLevel(plan);
  // `?nivel=` de un nivel que no compró (un enlace viejo o compartido): se ofrece comprarlo.
  const missing =
    !plan.custom && initialLevel !== null && !owns(initialLevel) ? initialLevel : null;
  const [level, setLevel] = useState<LevelName | null>(first);
  // Un enlace a otro `?nivel=` del mismo plan no vuelve a montar la página: se abre ese nivel.
  const [shownInitial, setShownInitial] = useState(initialLevel);
  if (initialLevel !== shownInitial) {
    setShownInitial(initialLevel);
    if (owns(initialLevel)) setLevel(initialLevel);
  }
  // Elegido aquí (selector o «Tus otros planes»): queda en la URL para que al recargar se abra.
  // Un `?nivel=` que no tiene queda tal cual hasta que elija otro.
  const choose = (next: LevelName) => {
    setLevel(next);
    rememberLevel(next);
  };
  const overview = useOverview();
  // «Sube a Intermedio» (`NIV-4`): la API lo ofrece en el Básico si no tiene el Intermedio.
  const levelUp =
    overview.data?.ownedPlans.find((owned) => owned.slug === plan.slug && owned.levelUp)?.levelUp ??
    null;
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
      {missing && (
        <MissingLevelNotice
          level={missing}
          productSlug={overview.data ? planProductSlug(overview.data, plan.slug) : null}
          planSlug={plan.slug}
          loading={overview.isPending}
        />
      )}
      {/* Escritorio ancho: navegación | día | progreso. Mediano: el progreso arriba del día.
          Celular: progreso, navegación y el día. */}
      {/* Sin separación vertical en la grilla de escritorio: si el progreso no se muestra (falló el
          overview), su fila queda en 0 sin dejar un hueco arriba del día. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-0 xl:grid-cols-[14rem_minmax(0,1fr)_17rem]">
        <PlansProgress
          slug={plan.slug}
          name={plan.name}
          level={level}
          onOpenLevel={choose}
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
              // Personalizado (o un plan con un solo nivel): sin selector (spec `LevelTabs`). Con
              // solo el Básico, debajo, «Sube a Intermedio».
              plan.levels.length > 1 || levelUp ? (
                <>
                  {plan.levels.length > 1 ? (
                    <LevelPicker levels={plan.levels} value={level} onChange={choose} />
                  ) : null}
                  {levelUp ? <LevelUpLink offer={levelUp} planName={plan.name} /> : null}
                </>
              ) : undefined
            }
          />
        )}
      </div>
    </>
  );
}

/**
 * El `?nivel=` pedía un nivel que no compró (politicas.md `NIV-1`: cada nivel se compra aparte):
 * se abre el que tiene y se ofrece comprar ese en el checkout del plan, o en la página del deporte
 * si el overview no dice cuál es el producto.
 */
function MissingLevelNotice({
  level,
  productSlug,
  planSlug,
  loading,
}: {
  level: PurchaseLevel;
  productSlug: string | null;
  planSlug: string;
  /** El overview (que dice el producto) aún carga: sin botón, para no ir a otra página. */
  loading: boolean;
}) {
  const label = purchaseLevelLabel(level);
  return (
    <div
      role="status"
      className="border-border flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2 text-sm">
        <Lock className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          No tienes el nivel {label}. Cada nivel se compra aparte; mientras tanto, aquí está el que
          tienes.
        </span>
      </p>
      {loading ? (
        <Skeleton className="h-11 w-full shrink-0 sm:w-40" />
      ) : (
        <Link
          href={
            productSlug
              ? checkoutPath(productSlug, null, level)
              : `/planes/${encodeURIComponent(planSlug)}`
          }
          className={cn(buttonVariants({ variant: "outline" }), "w-full shrink-0 sm:w-auto")}
        >
          Comprar {label}
        </Link>
      )}
    </div>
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
