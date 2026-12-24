import { approvalRate, ORDER_STATUSES, type StatusTone } from "../domain/sales-report";

const TONE_BG: Record<StatusTone, string> = {
  success: "bg-success",
  danger: "bg-danger",
  warning: "bg-warning",
  neutral: "bg-muted-foreground/40",
};

/**
 * Cómo terminaron las órdenes creadas en el rango: una barra apilada con los colores de estado
 * (separados por 2 px) y la lista con nombre y cantidad, para que el color nunca vaya solo.
 */
export function PaymentStatus({ byStatus }: { byStatus: Record<string, number> }) {
  const rows = ORDER_STATUSES.map((s) => ({ ...s, count: byStatus[s.status] ?? 0 })).filter(
    (row) => row.count > 0,
  );
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const rate = approvalRate(byStatus);

  if (total === 0) {
    return <p className="text-muted-foreground text-sm">Nadie intentó pagar en este rango.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      {rate !== null ? (
        <p className="text-sm">
          <span className="font-display text-3xl tabular-nums">{`${rate} %`}</span>{" "}
          <span className="text-muted-foreground">de los pagos se aprobó</span>
        </p>
      ) : null}
      <div aria-hidden className="flex h-3 gap-[2px] overflow-hidden rounded-full">
        {rows.map((row) => (
          <div
            key={row.status}
            className={TONE_BG[row.tone]}
            style={{ flexGrow: row.count, flexBasis: 0, minWidth: 4 }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-2 text-sm" aria-label="Estado de los pagos">
        {rows.map((row) => (
          <li key={row.status} className="flex items-center gap-2">
            <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${TONE_BG[row.tone]}`} />
            <span className="min-w-0 flex-1 truncate">{row.label}</span>
            <span className="font-medium tabular-nums">{row.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
