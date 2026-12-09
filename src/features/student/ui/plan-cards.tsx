import { Lock } from "lucide-react";
import Link from "next/link";

import { formatDate } from "@/shared/lib/format-date";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "@/shared/ui/button";
import { PriceTag } from "@/shared/ui/price-tag";
import { Progress } from "@/shared/ui/progress";

import {
  progressLabel,
  progressPercent,
  type CustomPlan,
  type LockedPlan,
  type OwnedPlan,
} from "../domain/overview";

// Tarjetas de «Mis planes» (COMPONENTES.md del design system, área del alumno). Sin foto: el
// overview no la trae y, como en SportCards, una tarjeta sin foto queda compacta en vez de dejar
// un bloque gris vacío.

const CARD = "bg-card text-card-foreground flex h-full flex-col gap-4 rounded-lg border p-4 md:p-6";

export const planPath = (slug: string) => `/mis-planes/${encodeURIComponent(slug)}`;

/** «Tu plan personalizado»: primera tarjeta, a todo el ancho, con borde `cta` de 2 px. */
export function CustomPlanBanner({ plan }: { plan: CustomPlan }) {
  return (
    <article
      aria-labelledby={`personalizado-${plan.slug}`}
      className={cn(CARD, "border-cta border-2 sm:flex-row sm:items-center sm:justify-between")}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-muted-foreground text-sm font-semibold">Tu plan personalizado</p>
        <h3 id={`personalizado-${plan.slug}`} className="font-display text-display-3 break-words">
          {plan.name}
        </h3>
        <p className="text-muted-foreground text-sm">Vence el {formatDate(plan.expiresAt)}</p>
      </div>
      <TrainLink slug={plan.slug} name={plan.name} />
    </article>
  );
}

/** Plan comprado: nombre, progreso («5 de 24 días»), vencimiento y «Entrenar». */
export function PlanCard({ plan }: { plan: OwnedPlan }) {
  const percent = progressPercent(plan.progress);
  const label = progressLabel(plan.progress);
  return (
    <article aria-labelledby={`plan-${plan.slug}`} className={CARD}>
      <h3 id={`plan-${plan.slug}`} className="font-display text-display-3 break-words">
        {plan.name}
      </h3>
      <div className="flex flex-col gap-2">
        {/* En el tema oscuro `muted` (el fondo de la barra) es el mismo color de la tarjeta: sin
            `bg-secondary`, una barra en 0 % no se ve. */}
        <Progress
          value={percent}
          aria-label={`Avance en ${plan.name}`}
          aria-valuetext={label}
          className="bg-secondary"
        />
        <p className="text-sm tabular-nums">{label}</p>
      </div>
      <p className="text-muted-foreground text-sm">Vence el {formatDate(plan.expiresAt)}</p>
      <TrainLink slug={plan.slug} name={plan.name} className="mt-auto" />
    </article>
  );
}

/**
 * Plan que no tiene, en gris (spec `LockedPlanCard`): candado, precio y `cta` «Desbloquear», que
 * lleva al checkout de su producto. Si no se vende suelto (`unlock: null`), no hay botón.
 */
export function LockedPlanCard({ plan }: { plan: LockedPlan }) {
  return (
    <article aria-labelledby={`bloqueado-${plan.slug}`} className={cn(CARD, "bg-muted/40")}>
      <div className="text-muted-foreground flex items-center gap-2">
        <Lock className="size-5 shrink-0" aria-hidden />
        <h3 id={`bloqueado-${plan.slug}`} className="font-display text-display-3 break-words">
          {plan.name}
        </h3>
      </div>
      {plan.unlock ? (
        <>
          <PriceTag priceCop={plan.unlock.priceCop} size="sm" />
          <Link
            href={`/checkout/${encodeURIComponent(plan.unlock.productSlug)}`}
            className={cn(buttonVariants({ variant: "cta" }), "mt-auto w-full")}
          >
            Desbloquear<span className="sr-only"> {plan.name}</span>
          </Link>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">No está a la venta por ahora.</p>
      )}
    </article>
  );
}

function TrainLink({ slug, name, className }: { slug: string; name: string; className?: string }) {
  return (
    <Link
      href={planPath(slug)}
      className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-auto", className)}
    >
      Entrenar<span className="sr-only"> {name}</span>
    </Link>
  );
}
