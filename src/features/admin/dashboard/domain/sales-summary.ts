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

/** «1 vigente», «5 vigentes». */
export function activeCountText(count: number): string {
  return count === 1 ? "1 vigente" : `${count} vigentes`;
}

/** Quién pagó: el nombre si lo hay; si no (órdenes viejas), el correo. */
export const payerText = (payment: RecentPayment) => payment.name ?? payment.email;
