import { formatCop } from "@/shared/lib/format-cop";
import { PriceTag } from "@/shared/ui/price-tag";

import type { CustomPlan } from "../domain/custom-plan";

/**
 * Desglose del cobro (spec `CustomPlanForm`, como `OrderSummary`): precio, crédito del acceso
 * directo en `success` y el total en `PriceTag`. Los tres números vienen de la API: el front no
 * resta nada.
 */
export function PaymentBreakdown({
  plan,
}: {
  plan: Pick<CustomPlan, "priceCop" | "creditCop" | "totalCop">;
}) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
        <dt>Precio del plan</dt>
        <dd className="text-right tabular-nums">{formatCop(plan.priceCop)}</dd>
        <dt className={plan.creditCop > 0 ? "text-success" : "text-muted-foreground"}>
          Crédito del acceso directo
        </dt>
        <dd
          className={
            plan.creditCop > 0
              ? "text-success text-right tabular-nums"
              : "text-muted-foreground text-right tabular-nums"
          }
        >
          {plan.creditCop > 0 ? (
            <>
              <span aria-hidden>−</span>
              <span className="sr-only">menos </span>
              {formatCop(plan.creditCop)}
            </>
          ) : (
            "Sin crédito"
          )}
        </dd>
      </dl>
      <div className="border-border flex items-baseline justify-between gap-4 border-t pt-3">
        <span className="font-medium">Total a pagar</span>
        <PriceTag priceCop={plan.totalCop} size="sm" />
      </div>
    </div>
  );
}
