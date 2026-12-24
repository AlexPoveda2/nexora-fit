import { TrendingDown, TrendingUp } from "lucide-react";

import { formatCop } from "@/shared/lib/format-cop";
import { cn } from "@/shared/lib/utils";

import {
  averageTicket,
  changePercent,
  changeText,
  REPORT_RANGES,
  type SalesReport,
} from "../domain/sales-report";

/**
 * Los números del rango: ingresos (en rojo, el dato principal), ventas, ticket promedio y alumnos
 * nuevos. Ingresos y ventas se comparan con el rango anterior del mismo largo.
 */
export function ReportKpis({ report }: { report: SalesReport }) {
  const previous = REPORT_RANGES.find((r) => r.value === report.range)?.previous ?? "";
  const { current, previous: before } = report;
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile
        label="Ingresos"
        value={formatCop(current.totalCop)}
        highlight
        change={changePercent(current.totalCop, before.totalCop)}
        hint={`vs. ${previous}`}
      />
      <Tile
        label="Ventas"
        value={String(current.count)}
        change={changePercent(current.count, before.count)}
        hint={`vs. ${previous}`}
      />
      <Tile
        label="Ticket promedio"
        value={formatCop(averageTicket(current))}
        hint="Lo cobrado por venta"
      />
      <Tile
        label="Alumnos nuevos"
        value={String(report.newStudents)}
        hint={`${report.studentsTotal} alumnos en total`}
      />
    </dl>
  );
}

function Tile({
  label,
  value,
  hint,
  change,
  highlight = false,
}: {
  label: string;
  value: string;
  hint: string;
  /** `undefined`: no se compara; `null`: no había con qué comparar. */
  change?: number | null;
  highlight?: boolean;
}) {
  return (
    <div className={cn("bg-card flex min-w-0 flex-col gap-1 rounded-lg border p-4 md:p-5")}>
      <dt className="text-muted-foreground text-sm font-medium">{label}</dt>
      <dd
        className={cn(
          "font-display truncate text-3xl tabular-nums md:text-4xl",
          highlight && "text-price",
        )}
      >
        {value}
      </dd>
      <dd className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
        {change !== undefined ? <Change percent={change} /> : null}
        <span>{change === null ? "Sin ventas antes" : hint}</span>
      </dd>
    </div>
  );
}

/** Sube en verde, baja en rojo, con ícono y signo (el color nunca va solo). */
function Change({ percent }: { percent: number | null }) {
  if (percent === null) return null;
  const up = percent >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular-nums",
        up ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
      )}
    >
      <Icon className="size-3" aria-hidden />
      {changeText(percent)}
    </span>
  );
}
