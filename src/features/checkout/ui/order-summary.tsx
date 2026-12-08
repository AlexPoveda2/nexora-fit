import { CalendarDays } from "lucide-react";

import { formatCop } from "@/shared/lib/format-cop";
import { PriceTag } from "@/shared/ui/price-tag";

import { formatAccessDuration } from "../domain/checkout-form";
import type { Quote } from "../domain/quote";

// Los planes llegan como slug ("boxeo"): para el resumen basta con la mayúscula inicial.
function planName(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ");
}

/**
 * Resumen de la compra (spec OrderSummary de COMPONENTES.md): producto, qué incluye, duración del
 * acceso, crédito en `success` y total en `PriceTag`. Todos los montos vienen de la API; el
 * front no resta el crédito (UX.md, «Precios»).
 */
export function OrderSummary({ quote }: { quote: Quote }) {
  const hasCredit = quote.creditCop > 0;
  return (
    <section
      aria-labelledby="resumen-titulo"
      className="bg-muted flex flex-col gap-4 rounded-lg p-4 md:p-6"
    >
      <h2 id="resumen-titulo" className="text-muted-foreground text-sm font-medium">
        Resumen
      </h2>

      <div className="flex flex-col gap-1">
        <p className="text-xl font-semibold">{quote.name}</p>
        {quote.includes.length > 1 && (
          <p className="text-muted-foreground text-sm">
            Incluye {quote.includes.map(planName).join(", ")}
          </p>
        )}
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
          <CalendarDays className="size-4" aria-hidden />
          Acceso por {formatAccessDuration(quote.accessDays)}
        </p>
      </div>

      {hasCredit && (
        <dl className="border-border grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-t pt-4 text-sm">
          <dt>Precio</dt>
          <dd className="text-right tabular-nums">{formatCop(quote.priceCop)}</dd>
          <dt className="text-success">{quote.creditReason ?? "Crédito"}</dt>
          <dd className="text-success text-right tabular-nums">
            <span aria-hidden>−</span>
            <span className="sr-only">menos </span>
            {formatCop(quote.creditCop)}
          </dd>
        </dl>
      )}

      <div className="border-border flex items-baseline justify-between gap-4 border-t pt-4">
        <span className="font-medium">Total</span>
        <PriceTag priceCop={quote.totalCop} />
      </div>
    </section>
  );
}
