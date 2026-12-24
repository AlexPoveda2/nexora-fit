import { formatCop } from "@/shared/lib/format-cop";

import type { Share } from "../domain/sales-report";
import { salesCountText } from "../domain/sales-summary";

/**
 * Un reparto como barras horizontales de un solo color neutro (magnitud, no identidad; en el
 * panel el rojo no va en montos): nombre y monto
 * arriba, la barra con la parte del total y cuántas ventas. Los números van en texto, nunca solo
 * en la barra.
 */
export function ShareBars({ shares, label }: { shares: Share[]; label: string }) {
  if (shares.length === 0) {
    return <p className="text-muted-foreground text-sm">Sin ventas en este rango.</p>;
  }
  return (
    <ul className="flex flex-col gap-3" aria-label={label}>
      {shares.map((share) => {
        const percent = Math.round(share.share * 100);
        return (
          <li key={share.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium" title={share.label}>
                {share.label}
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatCop(share.totalCop)}
              </span>
            </div>
            <div className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden>
              <div
                className="bg-primary h-full rounded-full"
                // Una parte muy chica sigue viéndose (2 %), pero nunca pasa del 100 %.
                style={{ width: `${Math.min(100, Math.max(share.share > 0 ? 2 : 0, percent))}%` }}
              />
            </div>
            <p className="text-muted-foreground flex justify-between text-xs tabular-nums">
              <span>{salesCountText(share.count)}</span>
              <span>{`${percent} %`}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
