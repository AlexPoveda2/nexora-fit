"use client";

import { PackageX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import type { SessionStudent } from "../domain/quote";

import { CheckoutForm } from "./checkout-form";
import { OrderSummary } from "./order-summary";
import { useQuote } from "./use-quote";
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

/**
 * /checkout/[producto] (planeación §5.3): resumen arriba en celular y a la derecha desde `lg`, y
 * el formulario en una columna `max-w-md` (spec CheckoutForm y OrderSummary). La cotización se
 * pide en el cliente porque el crédito depende de la sesión del alumno.
 */
export function CheckoutView({ productSlug }: { productSlug: string }) {
  const quote = useQuote(productSlug);
  // Con sesión, el formulario arranca con su nombre y su correo: se espera a saberlo para no
  // cambiar los campos bajo los dedos. `/me` solo se pide si la cotización dice que hay sesión
  // (`hasSession`); si falla, se compra como visitante.
  const hasSession = quote.data?.hasSession === true;
  const session = useSessionStudent(hasSession);
  // Se fija el primer resultado: si la consulta cambia después (otra pestaña abrió sesión), no
  // se bloquea de golpe un correo que la persona ya escribió.
  // Con una cotización pedida en esta visita: una de la caché puede ser de antes de abrir sesión.
  const [student, setStudent] = useState<SessionStudent | null | undefined>(undefined);
  if (student === undefined && quote.data && quote.isFetchedAfterMount) {
    if (!hasSession) setStudent(null);
    else if (!session.isPending) setStudent(session.data ?? null);
  }

  return (
    <Container className="py-8 md:py-12">
      <h1 className="font-display text-display-2 mb-6 tracking-[0.01em] md:mb-8">
        Completa tu compra
      </h1>
      {quote.data && student !== undefined ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,24rem)] lg:justify-between">
          <div className="lg:order-last">
            <OrderSummary quote={quote.data} />
          </div>
          <CheckoutForm
            productSlug={productSlug}
            totalCop={quote.data.totalCop}
            student={student}
            hasCredit={quote.data.creditCop > 0}
          />
        </div>
      ) : quote.isPending || quote.data ? (
        <CheckoutSkeleton />
      ) : // Con datos ya cargados, un error al volver a pedir la cotización (p. ej. al volver de la
      // pestaña de los términos) no reemplaza el formulario: se perdería lo escrito.
      quote.error instanceof AppError && quote.error.code === "PRODUCT_UNAVAILABLE" ? (
        <EmptyState
          icon={PackageX}
          title={errorMessage(quote.error)}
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
