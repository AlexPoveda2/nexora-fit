"use client";

import { PackageX } from "lucide-react";
import Link from "next/link";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { AppError } from "@/shared/domain/errors";
import { formatMonths } from "@/shared/domain/durations";
import { levelParam, type PurchaseLevel } from "@/shared/domain/purchase-levels";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import type { Quote, SessionStudent } from "../domain/quote";

import { CheckoutForm } from "./checkout-form";
import { OrderSummary } from "./order-summary";
import { useQuote } from "./use-quote";
import { START_CHECKOUT_KEY } from "./use-start-checkout";
import { useSessionStudent } from "./use-session-student";

function CheckoutSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,24rem)] lg:justify-between">
      <Skeleton className="h-48 w-full lg:order-last" />
      <div className="flex w-full max-w-md flex-col gap-5">
        {[0, 1, 2].map((field) => (
          <Skeleton key={field} className="h-[4.5rem] w-full" />
        ))}
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

/** Deja la duración elegida en `?meses=`, sin navegar: al recargar se cotiza la misma. */
function rememberMonths(months: number | null) {
  const url = new URL(window.location.href);
  if (months === null) url.searchParams.delete("meses");
  else url.searchParams.set("meses", String(months));
  window.history.replaceState(window.history.state, "", url);
}

/** Deja el nivel elegido en `?nivel=` (`basico` / `intermedio`), como la duración. */
function rememberLevel(level: PurchaseLevel | null) {
  const url = new URL(window.location.href);
  if (level === null) url.searchParams.delete("nivel");
  else url.searchParams.set("nivel", levelParam(level));
  window.history.replaceState(window.history.state, "", url);
}

function isDurationUnavailable(error: unknown): boolean {
  return error instanceof AppError && error.code === "DURATION_UNAVAILABLE";
}

/** Se pidió un nivel en un producto sin niveles (p. ej. `?nivel=` en el acceso directo). */
function isLevelUnavailable(error: unknown): boolean {
  return error instanceof AppError && error.code === "LEVEL_UNAVAILABLE";
}

/**
 * /checkout/[producto] (planeación §5.3): resumen arriba en celular y a la derecha desde `lg`, y
 * el formulario en una columna `max-w-md` (spec CheckoutForm y OrderSummary). La cotización se
 * pide en el cliente porque el crédito depende de la sesión del alumno.
 */
export function CheckoutView({
  productSlug,
  initialMonths = null,
  initialLevel = null,
}: {
  productSlug: string;
  /** La de `?meses=N` (los correos de renovación y «Mis planes»); `null`, la de por defecto. */
  initialMonths?: number | null;
  /** El de `?nivel=` (renovación, «Sube a Intermedio», el catálogo); `null`, el Básico. */
  initialLevel?: PurchaseLevel | null;
}) {
  // La duración elegida (politicas.md `DUR-1`); `null` cotiza la de por defecto (12 meses).
  const [months, setMonths] = useState<number | null>(initialMonths);
  // Una de `?meses=` que ya no se vende (Sam la desactivó): se cotiza la de por defecto y se avisa.
  const [unavailableMonths, setUnavailableMonths] = useState<number | null>(null);
  // El nivel elegido en un plan o el pack (politicas.md `NIV-1`); `null` cotiza el Básico.
  const [level, setLevel] = useState<PurchaseLevel | null>(initialLevel);
  const quote = useQuote(productSlug, months, level);
  if (months !== null && isDurationUnavailable(quote.error)) {
    setUnavailableMonths(months);
    setMonths(null);
  }
  // Un `?nivel=` en un producto sin niveles no se vende así: se cotiza sin nivel, sin avisar.
  if (level !== null && isLevelUnavailable(quote.error)) setLevel(null);
  useEffect(() => rememberMonths(months), [months]);
  useEffect(() => rememberLevel(level), [level]);
  // La última cotización que llegó: si falla la de otra duración, el formulario sigue en pantalla.
  const lastQuote = useRef<Quote | null>(null);
  if (quote.data && !quote.isPlaceholderData) lastQuote.current = quote.data;
  const shown = quote.data ?? lastQuote.current;
  // Lo que se ve no es la duración elegida: no se paga hasta que llegue su cotización
  // (`updating`) o, si no se pudo cotizar, hasta reintentar o elegir otra (`failed`).
  const priceState = quote.isPlaceholderData
    ? "updating"
    : shown !== null && quote.data === undefined
      ? "failed"
      : "ready";
  // Mientras se crea la orden o abre el pago no se cambia la duración ni el nivel: el Widget
  // cobraría la otra.
  const paying = useIsMutating({ mutationKey: START_CHECKOUT_KEY }) > 0;

  function chooseMonths(next: number) {
    setUnavailableMonths(null);
    setMonths(next);
  }

  // Con sesión, el formulario arranca con su nombre y su correo: se espera a saberlo para no
  // cambiar los campos bajo los dedos. `/me` solo se pide si la cotización dice que hay sesión
  // (`hasSession`); si falla, se compra como visitante.
  const hasSession = shown?.hasSession === true;
  const session = useSessionStudent(hasSession);
  // Se fija el primer resultado: si la consulta cambia después (otra pestaña abrió sesión), no
  // se bloquea de golpe un correo que la persona ya escribió.
  // Con una cotización pedida en esta visita: una de la caché puede ser de antes de abrir sesión.
  const [student, setStudent] = useState<SessionStudent | null | undefined>(undefined);
  if (student === undefined && shown && quote.isFetchedAfterMount) {
    if (!hasSession) setStudent(null);
    else if (!session.isPending) setStudent(session.data ?? null);
  }

  return (
    <Container className="py-8 md:py-12">
      <h1 className="font-display text-display-2 mb-6 tracking-[0.01em] md:mb-8">
        Completa tu compra
      </h1>
      {/* Sin selector (acceso directo) no hay otra que elegir: no se avisa. */}
      {unavailableMonths !== null && shown && shown.options.length > 1 && (
        <p role="status" className="border-warning mb-6 rounded-lg border p-3 text-sm">
          La duración de {formatMonths(unavailableMonths)} ya no está a la venta. Elige otra.
        </p>
      )}
      {shown && student !== undefined ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,24rem)] lg:justify-between">
          <div className="lg:order-last">
            <OrderSummary
              quote={shown}
              selectedMonths={months}
              onMonthsChange={chooseMonths}
              selectedLevel={level}
              onLevelChange={setLevel}
              updating={priceState !== "ready"}
              choosingDisabled={paying}
              updateError={
                priceState === "failed" && !isDurationUnavailable(quote.error)
                  ? { message: errorMessage(quote.error), onRetry: () => quote.refetch() }
                  : null
              }
            />
          </div>
          <CheckoutForm
            productSlug={productSlug}
            months={shown.months}
            level={shown.level}
            accessDays={shown.accessDays}
            totalCop={shown.totalCop}
            student={student}
            hasCredit={shown.creditCop > 0}
            priceState={priceState}
          />
        </div>
      ) : quote.isPending ||
        shown ||
        (months !== null && isDurationUnavailable(quote.error)) ||
        (level !== null && isLevelUnavailable(quote.error)) ? (
        <CheckoutSkeleton />
      ) : // Con datos ya cargados, un error al volver a pedir la cotización (p. ej. al volver de la
      // pestaña de los términos) no reemplaza el formulario: se perdería lo escrito.
      // Sin ninguna duración a la venta, la de por defecto tampoco se cotiza: no se vende.
      (quote.error instanceof AppError && quote.error.code === "PRODUCT_UNAVAILABLE") ||
        isDurationUnavailable(quote.error) ? (
        <EmptyState
          icon={PackageX}
          title={errorMessage(new AppError("PRODUCT_UNAVAILABLE", 409))}
          description="Mira los planes que sí están a la venta."
          action={
            <Button asChild variant="outline">
              <Link href="/#deportes">Ver planes</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(quote.error)} onRetry={() => quote.refetch()} />
      )}
    </Container>
  );
}
