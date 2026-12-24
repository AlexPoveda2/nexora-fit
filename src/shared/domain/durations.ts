// Duraciones a la venta de planes y pack (politicas.md `DUR-1`): 1, 3, 6 y 12 meses. Los días
// de cada una y sus precios los dice la API; aquí solo el texto y el parámetro `?meses=` del
// checkout, que comparten el catálogo, «Mis planes», el checkout y el panel.

import { levelParam, type PurchaseLevel } from "./purchase-levels";

export const DURATION_MONTHS = [1, 3, 6, 12] as const;

/** Días fijos de cada duración (politicas.md `DUR-3`). */
const DAYS_BY_MONTHS: Record<number, number> = { 1: 30, 3: 90, 6: 180, 12: 365 };

/**
 * La duración de una orden por sus días (`access_days`), o `null` si no es una de las fijas (el
 * acceso directo, un producto sin duraciones o una orden sin días).
 */
export function monthsForDays(days: number | null): number | null {
  const match = DURATION_MONTHS.find((months) => DAYS_BY_MONTHS[months] === days);
  return match ?? null;
}

/** "1 mes", "3 meses", "6 meses" o "1 año". */
export function formatMonths(months: number): string {
  if (months > 0 && months % 12 === 0) {
    const years = months / 12;
    return years === 1 ? "1 año" : `${years} años`;
  }
  return months === 1 ? "1 mes" : `${months} meses`;
}

/**
 * La duración de `?meses=N`, o `null` si no viene o no es una de las que existen: entonces el
 * checkout cotiza la de por defecto. Que esté a la venta lo dice la API.
 */
export function parseMonthsParam(raw: string | string[] | undefined | null): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,2}$/.test(value)) return null;
  const months = Number(value);
  return (DURATION_MONTHS as readonly number[]).includes(months) ? months : null;
}

/**
 * El checkout de un producto, con la duración (`?meses=`) y el nivel (`?nivel=`,
 * politicas.md `NIV-1`) preseleccionados si se sabe cuáles.
 */
export function checkoutHref(
  productSlug: string,
  months?: number | null,
  level?: PurchaseLevel | null,
): string {
  const path = `/checkout/${encodeURIComponent(productSlug)}`;
  const query = [months ? `meses=${months}` : null, level ? `nivel=${levelParam(level)}` : null]
    .filter(Boolean)
    .join("&");
  return query ? `${path}?${query}` : path;
}
