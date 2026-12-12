// Catálogo público que alimenta la landing, /pack-completo y /acceso-directo (endpoints §4).
// Los precios son enteros en COP y los decide la API: el front no hace cuentas con ellos
// (guía front §7), ni siquiera el precio tachado del pack (`fullPriceCop`).

/** Niveles que se venden en los planes públicos. "custom" solo existe en planes personalizados. */
export type LevelName = "basic" | "intermediate";

import { formatMonths } from "@/shared/domain/durations";

/** Una duración a la venta de un plan o el pack (politicas.md `DUR-1`). */
export type DurationPrice = { months: number; accessDays: number; priceCop: number };

/** En el pack, cada duración trae su precio tachado: sus planes por separado, o 0 si no hay. */
export type PackDurationPrice = DurationPrice & { fullPriceCop: number };

/** Producto que se compra en /checkout/[producto]. */
export type ProductRef = {
  slug: string;
  /** El de la duración por defecto (12 meses, o la más larga a la venta). */
  priceCop: number;
  /** Las duraciones a la venta, de la más corta a la más larga; vacío en el acceso directo. */
  options: DurationPrice[];
};

/** Tarjeta de un deporte en la landing. */
export type PlanSummary = {
  slug: string;
  sport: string;
  name: string;
  tagline: string;
  /** `null` mientras Sam no haya subido la foto: la UI muestra un respaldo. */
  imageUrl: string | null;
  levels: LevelName[];
  /** `null` si el plan no tiene producto activo: se muestra, pero no se puede comprar. */
  product: ProductRef | null;
};

export type PackOffer = Omit<ProductRef, "options"> & {
  /** Suma de los 4 planes según la API, para el precio tachado. */
  fullPriceCop: number;
  options: PackDurationPrice[];
};

export type DirectAccessOffer = ProductRef & {
  accessDays: number;
};

export type Catalog = {
  plans: PlanSummary[];
  pack: PackOffer | null;
  directAccess: DirectAccessOffer | null;
};

/**
 * El precio que se anuncia (issue #200): con varias duraciones a la venta, la más barata y
 * «Desde»; si no, el de la API. No es una cuenta con precios (guía front §7): se elige uno de los
 * que entrega la API, junto con su duración (`option`, para el tachado del pack).
 */
export function advertisedPrice<T extends DurationPrice>(product: {
  priceCop: number;
  options: readonly T[];
}): { priceCop: number; from: boolean; option: T | null } {
  if (product.options.length < 2) {
    return { priceCop: product.priceCop, from: false, option: product.options[0] ?? null };
  }
  const cheapest = product.options.reduce((best, option) =>
    option.priceCop < best.priceCop ? option : best,
  );
  return { priceCop: cheapest.priceCop, from: true, option: cheapest };
}

const DISJUNCTION = new Intl.ListFormat("es", { type: "disjunction" });

/** "En 1 mes, 3 meses o 1 año", o `null` si se vende en una sola duración (no hay qué elegir). */
export function durationsLabel(options: readonly DurationPrice[]): string | null {
  if (options.length < 2) return null;
  return `En ${DISJUNCTION.format(options.map((option) => formatMonths(option.months)))}`;
}
