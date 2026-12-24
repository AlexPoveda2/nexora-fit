"use client";

import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { KpiTiles } from "./kpi-tiles";
import { RecentPayments } from "./recent-payments";
import { SalesReportSection } from "./sales-report-section";
import { useSalesSummary } from "./use-sales-summary";

/**
 * /admin, el Dashboard (TF-61, HUF-24; issue #212): arriba, lo de hoy, la semana y el mes y lo que
 * Sam tiene que atender; luego el reporte de un rango con gráficas; al final, los últimos pagos.
 * Pensado primero para el celular de Sam.
 * Mientras carga, esqueletos (nunca totales en cero); si falla, el error con «Reintentar». Si ya
 * había totales y falla al actualizarlos (p. ej. al volver a la pestaña con mala señal), se siguen
 * viendo con un aviso: perderlos no ayuda a nadie.
 */
export function DashboardView() {
  const summary = useSalesSummary();

  return (
    <div className="flex flex-col gap-8 px-4 py-6 lg:px-8 lg:py-10">
      {/* En celular, el título ya está en la barra superior de AdminShell. */}
      <div className="flex flex-col gap-1 max-lg:sr-only">
        <h1 className="font-display text-display-2 tracking-[0.01em]">Dashboard</h1>
        <p className="text-muted-foreground text-sm">
          Cómo van las ventas y lo que hay por atender.
        </p>
      </div>
      {summary.data === undefined ? (
        summary.isError && !summary.isFetching ? (
          <ErrorState
            message={errorMessage(summary.error)}
            onRetry={() => void summary.refetch()}
          />
        ) : (
          <DashboardSkeleton />
        )
      ) : (
        <>
          {summary.isError ? (
            <div
              role="alert"
              className="border-border flex flex-wrap items-center justify-between gap-x-3 rounded-lg border px-4 py-2 text-sm"
            >
              <p>No pudimos actualizar las ventas. {errorMessage(summary.error)}</p>
              <Button
                variant="outline"
                disabled={summary.isFetching}
                onClick={() => void summary.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}
          <KpiTiles summary={summary.data} />
        </>
      )}
      {/* El reporte se pide a la vez que los totales, con su propio estado de carga y error. */}
      <SalesReportSection />
      {summary.data ? <RecentPayments payments={summary.data.recentPayments} /> : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-6" aria-busy aria-label="Cargando las ventas">
      <div className="grid gap-3 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full md:h-32" />
        ))}
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full md:h-12" />
        ))}
      </div>
    </div>
  );
}
