/**
 * Porcentaje de ahorro de la insignia «Ahorra X %» (UX.md «Precios» del design system), derivado
 * de dos precios que entrega la API. Redondea hacia abajo para no prometer más de lo real.
 * `null` si no hay ahorro de al menos 1 % (sin precio anterior, o no es mayor que el vigente).
 */
export function savingsPercent(priceCop: number, beforeCop: number | undefined): number | null {
  if (beforeCop === undefined || !Number.isFinite(beforeCop) || !Number.isFinite(priceCop)) {
    return null;
  }
  if (beforeCop <= 0 || priceCop < 0 || priceCop >= beforeCop) return null;
  // En enteros (pesos × 100) y luego la división: 62,5 → 62, sin errores de coma flotante.
  const percent = Math.floor(((beforeCop - priceCop) * 100) / beforeCop);
  return percent >= 1 ? percent : null;
}
