"use client";

import { useId, useState, type KeyboardEvent } from "react";

import { formatCop } from "@/shared/lib/format-cop";
import { cn } from "@/shared/lib/utils";

import {
  bucketLongLabel,
  bucketShortLabel,
  type Granularity,
  type SalesBucket,
} from "../domain/sales-report";
import { salesCountText } from "../domain/sales-summary";

const COMPACT_COP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Cada cuántos tramos se escribe la fecha en el eje, para que no se pisen en el celular. */
const LABEL_EVERY: Record<Granularity, number> = { day: 7, week: 4, month: 2 };

/**
 * Ingresos del rango como barras verticales rojas (una serie: sin leyenda). El último tramo está
 * en curso y se pinta más claro. Al pasar el mouse, tocar una barra o moverse con las flechas
 * (la gráfica recibe el foco), arriba se lee la fecha, el monto y las ventas de ese tramo; sin
 * nada elegido, el total del rango. Para lectores de pantalla, la misma información en una tabla.
 */
export function IncomeChart({
  series,
  granularity,
  totalCop,
  count,
}: {
  series: SalesBucket[];
  granularity: Granularity;
  totalCop: number;
  count: number;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...series.map((b) => b.totalCop), 0);
  const selected = active !== null ? series[active] : undefined;
  const last = series.length - 1;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -1 : 1;
    setActive((current) =>
      Math.min(last, Math.max(0, (current ?? last + (step > 0 ? -1 : 1)) + step)),
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm" aria-live="polite">
        <span className="font-medium">
          {selected ? bucketLongLabel(selected, granularity) : "Todo el rango"}
        </span>
        <span className="font-display text-price text-2xl tabular-nums">
          {formatCop(selected ? selected.totalCop : totalCop)}
        </span>
        <span className="text-muted-foreground">
          {salesCountText(selected ? selected.count : count)}
          {selected && active === last ? " · en curso" : ""}
        </span>
      </p>

      <div className="flex gap-2">
        {/* Eje Y mínimo: solo el máximo y el cero, en gris (la cuadrícula no compite con las barras). */}
        <div
          aria-hidden
          className="text-muted-foreground flex h-44 flex-col justify-between py-0 text-right text-[11px] tabular-nums md:h-56 lg:h-80"
        >
          <span>{max > 0 ? COMPACT_COP.format(max) : ""}</span>
          <span>$ 0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="img"
            aria-label={`Ingresos por ${GRANULARITY_NAME[granularity]}. Usa las flechas para recorrerlos.`}
            aria-describedby={`${id}-tabla`}
            tabIndex={0}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
            onMouseLeave={() => setActive(null)}
            className="focus-visible:ring-ring/50 relative flex h-44 items-end gap-[2px] rounded-md border-b border-dashed outline-none focus-visible:ring-[3px] md:h-56 lg:h-80"
          >
            <div
              aria-hidden
              className="border-border absolute inset-x-0 top-0 border-t border-dashed"
            />
            {series.map((bucket, index) => {
              const height = max > 0 ? (bucket.totalCop / max) * 100 : 0;
              return (
                <div
                  key={bucket.since}
                  className="flex h-full min-w-0 flex-1 cursor-default items-end"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => setActive(index)}
                >
                  <div
                    className={cn(
                      "w-full rounded-t-[4px] transition-opacity",
                      bucket.totalCop > 0 ? "bg-cta" : "bg-muted",
                      index === last && "opacity-60",
                      active !== null && active !== index && "opacity-35",
                    )}
                    style={{ height: bucket.totalCop > 0 ? `max(${height}%, 3px)` : "2px" }}
                  />
                </div>
              );
            })}
          </div>
          <div aria-hidden className="mt-1.5 flex gap-[2px]">
            {series.map((bucket, index) => (
              <span
                key={bucket.since}
                className="text-muted-foreground min-w-0 flex-1 overflow-visible text-center text-[11px] whitespace-nowrap"
              >
                {index % LABEL_EVERY[granularity] === last % LABEL_EVERY[granularity]
                  ? bucketShortLabel(bucket, granularity)
                  : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <table id={`${id}-tabla`} className="sr-only">
        <caption>Ingresos por {GRANULARITY_NAME[granularity]}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Ingresos</th>
            <th scope="col">Ventas</th>
          </tr>
        </thead>
        <tbody>
          {series.map((bucket) => (
            <tr key={bucket.since}>
              <th scope="row">{bucketLongLabel(bucket, granularity)}</th>
              <td>{formatCop(bucket.totalCop)}</td>
              <td>{bucket.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const GRANULARITY_NAME: Record<Granularity, string> = {
  day: "día",
  week: "semana",
  month: "mes",
};
