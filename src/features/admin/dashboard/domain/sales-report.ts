// Reporte del dashboard (`GET /admin/dashboard/report`, nexorafit-back#281): los ingresos de un
// rango en el tiempo y repartidos por producto, nivel y duración. Los tramos y los totales los
// calcula la API con la hora de Colombia; aquí solo se derivan porcentajes y textos.

import type { SalesPeriod } from "./sales-summary";

export type ReportRange = "30d" | "13w" | "12m";
export type Granularity = "day" | "week" | "month";

export const REPORT_RANGES: readonly { value: ReportRange; label: string; previous: string }[] = [
  { value: "30d", label: "30 días", previous: "los 30 días anteriores" },
  { value: "13w", label: "13 semanas", previous: "las 13 semanas anteriores" },
  { value: "12m", label: "12 meses", previous: "los 12 meses anteriores" },
];

export const DEFAULT_REPORT_RANGE: ReportRange = "30d";

export type ProductType = "plan" | "pack" | "direct_access" | "custom";

export type SalesBucket = { since: string; until: string; count: number; totalCop: number };

export type ProductSales = {
  /** `null` si el producto ya no existe. */
  product: { id: string; slug: string; name: string; type: ProductType } | null;
  count: number;
  totalCop: number;
};

/** `level: null`: compras de antes de los niveles, que dan los dos (politicas.md `NIV-6`). */
export type LevelSales = {
  level: "basic" | "intermediate" | null;
  count: number;
  totalCop: number;
};

/** `months: null`: se vendió con otra cantidad de días. */
export type DurationSales = { months: number | null; count: number; totalCop: number };

/** `city: null`: se sabe el país pero no la ciudad. */
export type CitySales = { city: string | null; count: number; totalCop: number };

/**
 * Ventas de un país (código ISO 3166-1, `CO`) y sus ciudades, de lo que más vendió a lo que menos.
 * `country: null` es «Sin ubicación»: lo vendido antes de guardarla, los links de pago y las IP
 * que no se pudieron ubicar (back `politicas.md` `DAT-1`).
 */
export type CountrySales = {
  country: string | null;
  count: number;
  totalCop: number;
  cities: CitySales[];
};

export type SalesReport = {
  range: ReportRange;
  granularity: Granularity;
  current: SalesPeriod;
  /** El rango anterior del mismo largo, para comparar. */
  previous: SalesPeriod;
  /** Todos los tramos, también los que no tienen ventas. El último está en curso. */
  series: SalesBucket[];
  byProduct: ProductSales[];
  byLevel: LevelSales[];
  byDuration: DurationSales[];
  byLocation: CountrySales[];
  /** Ventas del rango que le crearon la llave a alguien (su primera compra). */
  newStudents: number;
  studentsTotal: number;
  /** Órdenes creadas en el rango, por estado guardado (`approved`, `declined`…). */
  ordersByStatus: Record<string, number>;
};

/** Una fila de un reparto: nombre, cuántas ventas, cuánto y qué parte del total es. */
export type Share = { key: string; label: string; count: number; totalCop: number; share: number };

/**
 * Cuánto cambió respecto al rango anterior, en puntos porcentuales enteros. `null` si antes no hubo
 * ventas: «+∞ %» no le dice nada a nadie.
 */
export function changePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** «+12 %», «−8 %», «0 %» (con el signo menos tipográfico). */
export function changeText(percent: number): string {
  if (percent > 0) return `+${percent} %`;
  if (percent < 0) return `−${Math.abs(percent)} %`;
  return "0 %";
}

/** Lo que se cobra en promedio por venta (redondeado al peso); 0 sin ventas. */
export function averageTicket(period: SalesPeriod): number {
  return period.count > 0 ? Math.round(period.totalCop / period.count) : 0;
}

/** La parte de cada fila sobre el total (0 a 1). Un total en cero no divide entre cero. */
function withShares<T extends { count: number; totalCop: number }>(
  rows: T[],
  toRow: (row: T, index: number) => { key: string; label: string },
): Share[] {
  const total = rows.reduce((sum, row) => sum + row.totalCop, 0);
  return rows.map((row, index) => ({
    ...toRow(row, index),
    count: row.count,
    totalCop: row.totalCop,
    share: total > 0 ? row.totalCop / total : 0,
  }));
}

export function productShares(rows: ProductSales[]): Share[] {
  // Cada producto borrado es su propia fila: la clave no puede repetirse.
  return withShares(rows, (row, index) => ({
    key: row.product?.id ?? `borrado-${index}`,
    label: row.product?.name ?? "Producto borrado",
  }));
}

const TYPE_LABEL: Record<string, string> = {
  plan: "Planes por deporte",
  pack: "Pack completo",
  direct_access: "Acceso directo",
  custom: "Planes personalizados",
};

/** Lo vendido por tipo de producto, de lo que más vendió a lo que menos. Sin filas vacías. */
export function typeShares(rows: ProductSales[]): Share[] {
  const totals = new Map<string, { count: number; totalCop: number }>();
  for (const row of rows) {
    const key = row.product?.type ?? "borrado";
    const current = totals.get(key) ?? { count: 0, totalCop: 0 };
    totals.set(key, {
      count: current.count + row.count,
      totalCop: current.totalCop + row.totalCop,
    });
  }
  const grouped = [...totals].map(([key, total]) => ({ key, ...total }));
  return withShares(grouped, (row) => ({
    key: row.key,
    label: TYPE_LABEL[row.key] ?? "Productos borrados",
  })).sort((a, b) => b.totalCop - a.totalCop);
}

const LEVEL_LABEL = { basic: "Básico", intermediate: "Intermedio" } as const;

export function levelShares(rows: LevelSales[]): Share[] {
  return withShares(rows, (row) => ({
    key: row.level ?? "ambos",
    label: row.level ? LEVEL_LABEL[row.level] : "Los dos (antes de los niveles)",
  }));
}

/** «1 mes», «3 meses», «1 año», u «Otra duración». */
export function durationLabel(months: number | null): string {
  if (months === null) return "Otra duración";
  if (months === 12) return "1 año";
  return months === 1 ? "1 mes" : `${months} meses`;
}

export function durationShares(rows: DurationSales[]): Share[] {
  return withShares(rows, (row) => ({
    key: String(row.months ?? "otra"),
    label: durationLabel(row.months),
  }));
}

const REGION_NAMES = new Intl.DisplayNames("es", { type: "region" });

/** El nombre del país en español («CO» → «Colombia»); el código si no se conoce. */
export function countryName(code: string | null): string {
  if (code === null) return "Sin ubicación";
  try {
    return REGION_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Un país del reparto con sus ciudades (la parte de cada ciudad es sobre su país). */
export type LocationShare = Share & { cities: Share[] };

/** Cuántas ciudades se nombran por país; el resto va junto en «Otras N ciudades». */
export const CITIES_SHOWN = 4;

export function locationShares(rows: CountrySales[]): LocationShare[] {
  const countries = withShares(rows, (row, index) => ({
    key: row.country ?? `sin-ubicacion-${index}`,
    label: countryName(row.country),
  }));
  return countries.map((country, index) => ({
    ...country,
    // Sin país tampoco hay ciudad: no se repite «Ciudad sin identificar» debajo.
    cities: rows[index]!.country === null ? [] : citiesShares(rows[index]!.cities),
  }));
}

function citiesShares(cities: CitySales[]): Share[] {
  const shown = cities.slice(0, CITIES_SHOWN);
  const rest = cities.slice(CITIES_SHOWN);
  const rows: { key: string; label: string; count: number; totalCop: number }[] = shown.map(
    (city, index) => ({
      key: city.city ?? `sin-ciudad-${index}`,
      label: city.city ?? "Ciudad sin identificar",
      count: city.count,
      totalCop: city.totalCop,
    }),
  );
  if (rest.length > 0) {
    rows.push({
      key: "otras",
      label: rest.length === 1 ? "Otra ciudad" : `Otras ${rest.length} ciudades`,
      count: rest.reduce((sum, city) => sum + city.count, 0),
      totalCop: rest.reduce((sum, city) => sum + city.totalCop, 0),
    });
  }
  const total = cities.reduce((sum, city) => sum + city.totalCop, 0);
  return rows.map((row) => ({ ...row, share: total > 0 ? row.totalCop / total : 0 }));
}

export type StatusTone = "success" | "danger" | "warning" | "neutral";

/** Los estados de las órdenes, en el orden en que se muestran. */
export const ORDER_STATUSES: readonly { status: string; label: string; tone: StatusTone }[] = [
  { status: "approved", label: "Aprobadas", tone: "success" },
  { status: "declined", label: "Rechazadas", tone: "danger" },
  { status: "expired", label: "Vencidas sin pagar", tone: "warning" },
  { status: "pending", label: "Pendientes", tone: "neutral" },
  { status: "voided", label: "Anuladas", tone: "neutral" },
  { status: "refunded", label: "Reembolsadas", tone: "neutral" },
];

/**
 * Qué parte de los intentos de pago terminó aprobada (aprobadas, después anuladas o reembolsadas,
 * sobre las que ya se resolvieron). `null` sin órdenes resueltas.
 */
export function approvalRate(byStatus: Record<string, number>): number | null {
  const paid = (byStatus.approved ?? 0) + (byStatus.voided ?? 0) + (byStatus.refunded ?? 0);
  const resolved = paid + (byStatus.declined ?? 0) + (byStatus.expired ?? 0);
  return resolved > 0 ? Math.round((paid / resolved) * 100) : null;
}

const DAY = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  timeZone: "America/Bogota",
});
const MONTH = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "America/Bogota" });
const MONTH_YEAR = new Intl.DateTimeFormat("es-CO", {
  month: "long",
  year: "numeric",
  timeZone: "America/Bogota",
});

/** «8 de dic.» → «8 dic»: corto para el eje. */
const short = (text: string) => text.replace(" de ", " ").replace(".", "");

/** La etiqueta corta del eje: «8 dic» (día o semana que empieza ese lunes) o «dic» (mes). */
export function bucketShortLabel(bucket: SalesBucket, granularity: Granularity): string {
  const date = new Date(bucket.since);
  return short((granularity === "month" ? MONTH : DAY).format(date));
}

/** La etiqueta larga del detalle: «8 dic», «Semana del 7 dic» o «diciembre de 2026». */
export function bucketLongLabel(bucket: SalesBucket, granularity: Granularity): string {
  const date = new Date(bucket.since);
  if (granularity === "month") return MONTH_YEAR.format(date);
  const day = short(DAY.format(date));
  return granularity === "week" ? `Semana del ${day}` : day;
}
