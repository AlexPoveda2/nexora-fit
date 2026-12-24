import { CalendarDays, TriangleAlert } from "lucide-react";

import { formatMonths } from "@/shared/domain/durations";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";
import { formatCop } from "@/shared/lib/format-cop";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { PriceTag } from "@/shared/ui/price-tag";

import { formatAccessDuration } from "../domain/checkout-form";
import type { Quote } from "../domain/quote";

import { DurationPicker } from "./duration-picker";
import { LevelPicker } from "./level-picker";

// Los planes llegan como slug ("boxeo"): para el resumen basta con la mayúscula inicial.
function planName(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ");
}

/** Una línea de descuento del desglose, en `success`, con el monto que manda la API. */
function Discount({ label, amountCop }: { label: string; amountCop: number }) {
  return (
    <>
      <dt className="text-success">{label}</dt>
      <dd className="text-success text-right tabular-nums">
        <span aria-hidden>−</span>
        <span className="sr-only">menos </span>
        {formatCop(amountCop)}
      </dd>
    </>
  );
}

/**
 * PAK-5 (politicas.md): el pack en esta duración cuesta menos que lo que les queda sin usar a sus
 * planes sueltos, así que esa diferencia se pierde. Lo dice con el monto de la API y propone la
 * duración en la que no se pierde nada, si hay una a la venta.
 */
function CreditLossNotice({
  quote,
  onMonthsChange,
  disabled,
}: {
  quote: Quote;
  onMonthsChange: (months: number) => void;
  disabled: boolean;
}) {
  const suggested = quote.options.some((option) => option.months === quote.suggestedMonths)
    ? quote.suggestedMonths
    : null;
  return (
    <div role="status" className="border-warning flex flex-col gap-3 rounded-lg border p-3 text-sm">
      <p className="flex items-start gap-2">
        <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          {quote.months ? `Con ${formatMonths(quote.months)}, ` : ""}lo que les queda a tus planes
          vale más que el pack: pierdes {formatCop(quote.creditLostCop)} de lo que ya pagaste.
          {suggested ? ` Con ${formatMonths(suggested)} no pierdes nada.` : ""}
        </span>
      </p>
      {suggested ? (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={disabled}
          onClick={() => onMonthsChange(suggested)}
        >
          Cambiar a {formatMonths(suggested)}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Resumen de la compra (spec OrderSummary de COMPONENTES.md): producto, qué incluye, el nivel (en
 * un plan o el pack, politicas.md `NIV-1`), la duración (a elegir si se vende en varias, `DUR-1`),
 * los descuentos (subir de nivel, `NIV-4`, y crédito) en `success` y total en `PriceTag`. Todos
 * los montos vienen de la API; el front no resta nada (UX.md, «Precios»).
 * Mientras llega la cotización de otra duración (`updating`), los montos de la anterior se ven
 * atenuados y no se puede pagar.
 */
export function OrderSummary({
  quote,
  selectedMonths = null,
  onMonthsChange = () => {},
  selectedLevel = null,
  onLevelChange = () => {},
  updating = false,
  choosingDisabled = false,
  updateError = null,
}: {
  quote: Quote;
  /** La duración elegida, aunque su cotización todavía no haya llegado. */
  selectedMonths?: number | null;
  onMonthsChange?: (months: number) => void;
  /** El nivel elegido, aunque su cotización todavía no haya llegado. */
  selectedLevel?: PurchaseLevel | null;
  onLevelChange?: (level: PurchaseLevel) => void;
  updating?: boolean;
  /** Se está abriendo el pago: no se cambia la duración ni el nivel. */
  choosingDisabled?: boolean;
  /** No se pudo cotizar la duración elegida: mensaje y reintento. */
  updateError?: { message: string; onRetry: () => void } | null;
}) {
  const hasCredit = quote.creditCop > 0;
  const hasLevelDiscount = quote.levelDiscountCop > 0;
  const canChoose = quote.months !== null && quote.options.length > 1;
  return (
    <section
      aria-labelledby="resumen-titulo"
      aria-busy={updating || undefined}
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
        {canChoose ? null : (
          <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CalendarDays className="size-4" aria-hidden />
            Acceso por{" "}
            {quote.months ? formatMonths(quote.months) : formatAccessDuration(quote.accessDays)}
          </p>
        )}
      </div>

      {quote.level !== null && (
        <LevelPicker
          value={selectedLevel ?? quote.level}
          onChange={onLevelChange}
          disabled={choosingDisabled}
        />
      )}

      {canChoose && (
        <DurationPicker
          options={quote.options}
          value={selectedMonths ?? quote.months ?? 12}
          onChange={onMonthsChange}
          disabled={choosingDisabled}
        />
      )}

      {updateError ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="text-danger">{updateError.message}</span>
          <Button
            type="button"
            variant="link"
            className="h-11 px-0 underline"
            onClick={updateError.onRetry}
          >
            Reintentar
          </Button>
        </div>
      ) : null}

      <div className={cn("flex flex-col gap-4 transition-opacity", updating && "opacity-50")}>
        {(hasCredit || hasLevelDiscount) && (
          <dl className="border-border grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-t pt-4 text-sm">
            <dt>Precio</dt>
            <dd className="text-right tabular-nums">{formatCop(quote.priceCop)}</dd>
            {hasLevelDiscount && (
              <Discount
                label={`Descuento por subir de nivel (${quote.levelDiscountPct} %)`}
                amountCop={quote.levelDiscountCop}
              />
            )}
            {hasCredit && (
              <Discount label={quote.creditReason ?? "Crédito"} amountCop={quote.creditCop} />
            )}
          </dl>
        )}

        <div className="border-border flex items-baseline justify-between gap-4 border-t pt-4">
          <span className="font-medium">Total</span>
          <PriceTag priceCop={quote.totalCop} />
        </div>
      </div>

      {!updating && quote.creditLostCop > 0 && (
        <CreditLossNotice
          quote={quote}
          onMonthsChange={onMonthsChange}
          disabled={choosingDisabled}
        />
      )}
    </section>
  );
}
