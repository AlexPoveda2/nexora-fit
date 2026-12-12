import { advertisedPrice, type PlanSummary } from "./catalog";
import type { LevelSummary, PublicPlan } from "./public-plan";

// Cifras de la landing. Todas salen de la API (/catalog y /plans/{slug}): la landing no inventa
// conteos («N videos», semanas, sesiones) ni precios.

/** Videos de técnica del temario de un plan (todas sus categorías). */
export function videoCount(plan: Pick<PublicPlan, "syllabus">): number {
  return plan.syllabus.reduce((total, group) => total + group.videos.length, 0);
}

/** "1 video de técnica" / "7 videos de técnica". */
export function videosLabel(count: number): string {
  return count === 1 ? "1 video de técnica" : `${count} videos de técnica`;
}

/**
 * Precio de un deporte suelto para la sección de precios: el menor de los planes a la venta (en
 * su duración más barata) y si hay otros más caros u otras duraciones (entonces se muestra
 * «Desde»). `null` si ningún plan tiene producto activo. No es una cuenta con precios (guía front
 * §7): solo se elige uno de los que entrega la API.
 */
export function singlePlanPrice(plans: readonly PlanSummary[]): {
  priceCop: number;
  varies: boolean;
} | null {
  const advertised = plans.flatMap((plan) => (plan.product ? [advertisedPrice(plan.product)] : []));
  if (advertised.length === 0) return null;
  const lowest = Math.min(...advertised.map((price) => price.priceCop));
  return {
    priceCop: lowest,
    varies: advertised.some((price) => price.from || price.priceCop !== lowest),
  };
}

/** Lista de chequeo de un nivel en la tarjeta del deporte (sin el conteo de videos). */
export function levelFacts(level: LevelSummary): string[] {
  return [
    `Rutina escrita de ${level.weeks} ${level.weeks === 1 ? "semana" : "semanas"}`,
    `${level.daysPerWeek} ${level.daysPerWeek === 1 ? "sesión" : "sesiones"} por semana`,
    `${level.minutesPerSession} min por sesión`,
  ];
}
