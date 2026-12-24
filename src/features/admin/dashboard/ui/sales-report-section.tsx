"use client";

import {
  BarChart3,
  CalendarRange,
  CircleCheck,
  Layers,
  MapPin,
  Package,
  Shapes,
} from "lucide-react";
import { useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  DEFAULT_REPORT_RANGE,
  durationShares,
  levelShares,
  productShares,
  REPORT_RANGES,
  typeShares,
  type ReportRange,
  type SalesReport,
} from "../domain/sales-report";

import { DashboardCard } from "./dashboard-card";
import { IncomeChart } from "./income-chart";
import { LocationSales } from "./location-sales";
import { PaymentStatus } from "./payment-status";
import { ReportKpis } from "./report-kpis";
import { ShareBars } from "./share-bars";
import { useSalesReport } from "./use-sales-report";

/**
 * El reporte del dashboard (issue #212): un rango (30 días, 13 semanas o 12 meses) con sus
 * números, la gráfica de ingresos y los repartos. Mientras llega otro rango se sigue viendo el
 * anterior, atenuado.
 *
 * Pendiente: «Ventas por ciudad y país» irá como otra tarjeta de la última fila cuando se decida de
 * dónde sale ese dato (hoy la API no lo guarda).
 */
export function SalesReportSection() {
  const [range, setRange] = useState<ReportRange>(DEFAULT_REPORT_RANGE);
  const report = useSalesReport(range);

  return (
    <section aria-labelledby="reporte-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="reporte-titulo" className="text-xl font-medium">
            Ingresos y ventas
          </h2>
          <p className="text-muted-foreground text-sm">
            Pagos aprobados, en hora de Colombia. Lo anulado no cuenta.
          </p>
        </div>
        <RangePicker value={range} onChange={setRange} />
      </div>

      {report.data === undefined ? (
        report.isError ? (
          <ErrorState message={errorMessage(report.error)} onRetry={() => void report.refetch()} />
        ) : (
          <ReportSkeleton />
        )
      ) : (
        <div
          className={cn(
            "flex flex-col gap-4 transition-opacity",
            report.isPlaceholderData && "opacity-60",
          )}
          aria-busy={report.isPlaceholderData}
        >
          {/* Lo que se ve es de antes: que no pase por actualizado (como los totales). */}
          {report.isError ? (
            <div
              role="alert"
              className="border-border flex flex-wrap items-center justify-between gap-x-3 rounded-lg border px-4 py-2 text-sm"
            >
              <p>No pudimos actualizar el reporte. {errorMessage(report.error)}</p>
              <Button
                variant="outline"
                disabled={report.isFetching}
                onClick={() => void report.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}
          <ReportBody report={report.data} />
        </div>
      )}
    </section>
  );
}

function ReportBody({ report }: { report: SalesReport }) {
  return (
    <>
      <ReportKpis report={report} />
      <div className="grid gap-4 lg:grid-cols-3">
        <DashboardCard
          title="Ingresos en el tiempo"
          icon={BarChart3}
          description={DESCRIPTION[report.granularity]}
          className="lg:col-span-2"
        >
          {/* Otro rango es otra gráfica: la barra elegida no pasa de uno a otro. */}
          <IncomeChart
            key={report.range}
            series={report.series}
            granularity={report.granularity}
            totalCop={report.current.totalCop}
            count={report.current.count}
          />
        </DashboardCard>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
          <DashboardCard title="Por tipo de producto" icon={Shapes}>
            <ShareBars shares={typeShares(report.byProduct)} label="Ventas por tipo de producto" />
          </DashboardCard>
          <DashboardCard
            title="Estado de los pagos"
            icon={CircleCheck}
            description="Órdenes creadas en el rango"
          >
            <PaymentStatus byStatus={report.ordersByStatus} />
          </DashboardCard>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <DashboardCard title="Por producto" icon={Package} className="md:col-span-2 xl:col-span-1">
          <ShareBars shares={productShares(report.byProduct)} label="Ventas por producto" />
        </DashboardCard>
        <DashboardCard title="Por nivel" icon={Layers} description="Planes y pack">
          <ShareBars shares={levelShares(report.byLevel)} label="Ventas por nivel" />
        </DashboardCard>
        <DashboardCard title="Por duración" icon={CalendarRange} description="Planes y pack">
          <ShareBars shares={durationShares(report.byDuration)} label="Ventas por duración" />
        </DashboardCard>
      </div>
      <DashboardCard
        title="Por país y ciudad"
        icon={MapPin}
        description="De lo que más vendió a lo que menos"
      >
        <LocationSales rows={report.byLocation} />
      </DashboardCard>
    </>
  );
}

const DESCRIPTION = {
  day: "Por día. El de hoy sigue en curso.",
  week: "Por semana, de lunes a domingo. La actual sigue en curso.",
  month: "Por mes. El actual sigue en curso.",
} as const;

/** Rango del reporte: botones de alternar (uno presionado), de 44 px de alto para el dedo. */
function RangePicker({
  value,
  onChange,
}: {
  value: ReportRange;
  onChange: (range: ReportRange) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Rango del reporte"
      className="bg-muted flex w-full rounded-lg p-1 sm:w-auto"
    >
      {REPORT_RANGES.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "focus-visible:ring-ring/50 min-h-11 flex-1 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] sm:flex-none",
            value === option.value
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div role="status" aria-busy aria-label="Cargando el reporte" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 w-full rounded-lg lg:col-span-2" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    </div>
  );
}
