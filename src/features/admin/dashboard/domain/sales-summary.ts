// Inicio del panel (planeación §10, contrato §10.0): las ventas de hoy, la semana y el mes, los
// últimos pagos y los accesos directos vigentes. Los periodos y los totales los calcula la API con
// la hora de Colombia; el front solo los muestra.

/** Un periodo: cuántas órdenes siguen aprobadas y cuánto se cobró (después de créditos). */
export type SalesPeriod = {
  count: number;
  totalCop: number;
  /** Inicio del periodo (incluido), con la hora de Colombia (`-05:00`). */
  since: string;
  /** Fin del periodo (excluido). */
  until: string;
};

export type RecentPayment = {
  orderId: string;
  reference: string;
  /** `null` si el producto ya no existe. */
  productName: string | null;
  /** `null` en órdenes viejas. */
  name: string | null;
  email: string;
  amountCop: number;
  paidAt: string;
};

export type SalesSummary = {
  today: SalesPeriod;
  week: SalesPeriod;
  month: SalesPeriod;
  /** Los 10 últimos pagos aprobados, del más nuevo al más viejo. */
  recentPayments: RecentPayment[];
  directAccessActive: number;
  /** Planes personalizados pagados que esperan a que Sam los autorice (politicas.md `ADM-5`). */
  awaitingAuthorization: number;
};

export type PeriodKey = "today" | "week" | "month";

export const PERIODS: readonly { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "week", label: "Esta semana" },
  { key: "month", label: "Este mes" },
];

/** «Sin ventas», «1 venta», «12 ventas». */
export function salesCountText(count: number): string {
  if (count === 0) return "Sin ventas";
  return count === 1 ? "1 venta" : `${count} ventas`;
}

/** «Ninguno», «1 plan», «3 planes». */
export function awaitingCountText(count: number): string {
  if (count === 0) return "Ninguno";
  return count === 1 ? "1 plan" : `${count} planes`;
}

/** «1 vigente», «5 vigentes». */
export function activeCountText(count: number): string {
  return count === 1 ? "1 vigente" : `${count} vigentes`;
}

/** Quién pagó: el nombre si lo hay; si no (órdenes viejas), el correo. */
export const payerText = (payment: RecentPayment) => payment.name ?? payment.email;

/** El día de Colombia `YYYY-MM-DD` anterior a otro (cálculo de calendario, sin reloj). */
function dayBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/**
 * Los días de Colombia del periodo, los dos incluidos, para filtrar la lista de órdenes: `since` y
 * `until` vienen con la hora de Colombia (`-05:00`), así que su fecha ya es la de allá, y `until`
 * está excluido.
 */
export function periodDays(period: SalesPeriod): { from: string; to: string } {
  return { from: period.since.slice(0, 10), to: dayBefore(period.until.slice(0, 10)) };
}
