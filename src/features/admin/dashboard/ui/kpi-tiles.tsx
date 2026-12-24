import { ChevronRight, Hourglass, MessageCircle } from "lucide-react";
import Link from "next/link";

import { ordersPathWith } from "@/features/admin/orders";
import { formatCop } from "@/shared/lib/format-cop";

import { cn } from "@/shared/lib/utils";

import {
  activeCountText,
  awaitingCountText,
  periodDays,
  PERIODS,
  salesCountText,
  type SalesSummary,
} from "../domain/sales-summary";

import { AWAITING_AUTHORIZATION_PATH, DIRECT_ACCESS_PATH } from "./paths";

/**
 * Spec `KpiTiles`: ventas de hoy, la semana y el mes, y lo que Sam tiene que atender. El monto va en
 * el color del texto, no en rojo (VISUAL.md, «Color en el panel»: rojo en un monto se lee como
 * pérdida). En celular, lo pendiente va primero y cada periodo es una fila (etiqueta y
 * cantidad a la izquierda, monto a la derecha) para que los tres quepan sin desplazarse; desde
 * `md`, tres tarjetas, y desde `xl` lo pendiente pasa a una columna a la derecha. Cada periodo lleva
 * a sus ventas: las órdenes aprobadas de esos días.
 */
export function KpiTiles({ summary }: { summary: SalesSummary }) {
  const awaiting = summary.awaitingAuthorization;
  return (
    <section
      aria-labelledby="ventas-titulo"
      className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(16rem,1fr)]"
    >
      <h2 id="ventas-titulo" className="sr-only">
        Ventas
      </h2>
      {/* Lo que Sam tiene que hacer (politicas.md `ADM-5`): con planes esperando, en `warning`
          para que se vea en el celular. */}
      <div className="flex flex-col gap-3 xl:col-start-2 xl:row-start-1">
        <Link
          href={AWAITING_AUTHORIZATION_PATH}
          className={cn(
            "hover:bg-muted/50 focus-visible:ring-ring/50 flex min-h-11 flex-1 items-center gap-3 rounded-lg border px-4 py-3 transition-colors outline-none focus-visible:ring-[3px]",
            awaiting > 0 ? "border-warning bg-warning/5" : "border-border",
          )}
        >
          <Hourglass
            className={cn(
              "size-5 shrink-0",
              awaiting > 0 ? "text-warning" : "text-muted-foreground",
            )}
            aria-hidden
          />
          <span className="flex-1">
            <span className="font-medium">Por autorizar</span>
            <span className="text-muted-foreground">
              {" · "}
              {awaitingCountText(awaiting)}
            </span>
          </span>
          <ChevronRight className="text-muted-foreground size-4" aria-hidden />
        </Link>
        <Link
          href={DIRECT_ACCESS_PATH}
          className="border-border hover:bg-muted/50 focus-visible:ring-ring/50 flex min-h-11 flex-1 items-center gap-3 rounded-lg border px-4 py-3 transition-colors outline-none focus-visible:ring-[3px]"
        >
          <MessageCircle className="text-muted-foreground size-5 shrink-0" aria-hidden />
          <span className="flex-1">
            <span className="font-medium">Acceso directo</span>
            <span className="text-muted-foreground">
              {" · "}
              {activeCountText(summary.directAccessActive)}
            </span>
          </span>
          <ChevronRight className="text-muted-foreground size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-3 xl:col-start-1 xl:row-start-1">
        {PERIODS.map(({ key, label }) => {
          const period = summary[key];
          return (
            <li key={key}>
              <Link
                href={ordersPathWith({ status: "approved", ...periodDays(period) })}
                className="border-border hover:bg-muted/50 focus-visible:ring-ring/50 grid h-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg border p-4 transition-colors outline-none focus-visible:ring-[3px] md:flex md:flex-col md:items-start md:p-5"
              >
                <p className="font-medium">{label}</p>
                <p className="font-display text-display-3 col-start-2 row-span-2 row-start-1 tabular-nums">
                  {formatCop(period.totalCop)}
                </p>
                <p className="text-muted-foreground text-sm">{salesCountText(period.count)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
