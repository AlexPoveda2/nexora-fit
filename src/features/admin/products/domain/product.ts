import { AppError } from "@/shared/domain/errors";

// Productos de la tienda que Sam edita desde el panel (TF-40, endpoints §10.8): precio, duración
// del acceso y si se vende. El slug, el nombre y el tipo no se editan. Los planes y el pack se
// venden en 1, 3, 6 y 12 meses (politicas.md `DUR-1`, `DUR-6`, `PRE-1`): Sam pone el precio de
// cada duración y cuáles están a la venta; sus días son fijos (`DUR-3`).

import { formatMonths } from "@/shared/domain/durations";

export type ProductType = "plan" | "pack" | "direct_access" | "custom";

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  plan: "Plan",
  pack: "Pack completo",
  direct_access: "Acceso directo",
  custom: "Plan personalizado",
};

/** Una duración de un plan o el pack, a la venta o no. */
export type ProductDuration = {
  months: number;
  accessDays: number;
  priceCop: number;
  active: boolean;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  type: ProductType;
  /** En un plan o el pack, los de la duración por defecto (12 meses, o la más larga a la venta). */
  priceCop: number;
  accessDays: number;
  active: boolean;
  /** Las 4 duraciones en un plan o el pack; vacío en el acceso directo y el personalizado. */
  options: ProductDuration[];
};

/** Se vende por duraciones: se editan ellas, no el precio ni los días sueltos. */
export const hasDurations = (product: Pick<Product, "options">) => product.options.length > 0;

/** Topes de la API: 1.500 es el mínimo que Wompi reporta para un cobro. */
export const MIN_PRICE_COP = 1_500;
export const MAX_PRICE_COP = 20_000_000;
export const MIN_ACCESS_DAYS = 1;
export const MAX_ACCESS_DAYS = 3_650;

/** El cambio de una duración: solo lo que cambia. */
export type DurationChange = { months: number; priceCop?: number; active?: boolean };

/** Lo que cambia (`PATCH /admin/products/{id}`, parcial). */
export type ProductChanges = {
  priceCop?: number;
  accessDays?: number;
  active?: boolean;
  options?: DurationChange[];
};

/** Una duración en el formulario, tal como se escribe. */
export type DurationDraft = { months: number; price: string; active: boolean };

/** El formulario tal como se escribe. */
export type ProductDraft = {
  price: string;
  accessDays: string;
  active: boolean;
  /** En un plan o el pack; vacío si no. */
  durations: DurationDraft[];
};

/** Campo del formulario: `price-3` es el precio de la duración de 3 meses. */
export type ProductField = "price" | "accessDays" | "durations" | `price-${number}`;
export type ProductIssues = Partial<Record<ProductField, string>>;

export const durationPriceField = (months: number): ProductField => `price-${months}`;

export const NO_DURATION_ON_SALE = "Deja al menos una duración a la venta.";

// El dominio no formatea moneda (eso es de la UI): los topes van escritos, iguales a MIN/MAX.
export const PRICE_RANGE_MESSAGE = "El precio va de $ 1.500 a $ 20.000.000.";
export const DAYS_RANGE_MESSAGE = `La duración va de ${MIN_ACCESS_DAYS} a ${MAX_ACCESS_DAYS} días.`;

export function toProductDraft(product: Product): ProductDraft {
  return {
    price: String(product.priceCop),
    accessDays: String(product.accessDays),
    active: product.active,
    durations: product.options.map((option) => ({
      months: option.months,
      price: String(option.priceCop),
      active: option.active,
    })),
  };
}

/**
 * El precio escrito en pesos enteros: acepta «180000», «180.000» o «$ 180.000». Con coma (centavos)
 * o cualquier otra cosa, `null`.
 */
export function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[\s$]/g, "");
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(cleaned)) return null;
  return Number(cleaned.replace(/\./g, ""));
}

function parseDays(text: string): number | null {
  const cleaned = text.trim();
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
}

function priceIssue(text: string): string | undefined {
  const price = parsePrice(text);
  if (!text.trim()) return "Escribe el precio.";
  if (price === null) return "En pesos enteros, sin centavos: 180.000.";
  if (price < MIN_PRICE_COP || price > MAX_PRICE_COP) return PRICE_RANGE_MESSAGE;
  return undefined;
}

/**
 * Con duraciones se validan sus precios (también los de las que no están a la venta: la API los
 * guarda igual) y que quede al menos una a la venta (`DUR-6`); sin ellas, el precio y los días.
 */
export function validateProduct(draft: ProductDraft): ProductIssues {
  const issues: ProductIssues = {};
  if (draft.durations.length > 0) {
    for (const duration of draft.durations) {
      const issue = priceIssue(duration.price);
      if (issue) issues[durationPriceField(duration.months)] = issue;
    }
    if (!draft.durations.some((duration) => duration.active)) {
      issues.durations = NO_DURATION_ON_SALE;
    }
    return issues;
  }
  const price = priceIssue(draft.price);
  if (price) issues.price = price;
  const days = parseDays(draft.accessDays);
  if (!draft.accessDays.trim()) issues.accessDays = "Escribe la duración en días.";
  else if (days === null || days < MIN_ACCESS_DAYS || days > MAX_ACCESS_DAYS) {
    issues.accessDays = DAYS_RANGE_MESSAGE;
  }
  return issues;
}

export const hasIssues = (issues: ProductIssues) => Object.keys(issues).length > 0;

/** Solo lo que cambió, con números y booleanos de verdad (la API es estricta con los tipos). */
export function productChanges(draft: ProductDraft, product: Product): ProductChanges {
  const changes: ProductChanges = {};
  if (draft.active !== product.active) changes.active = draft.active;
  if (hasDurations(product)) {
    const options: DurationChange[] = [];
    for (const duration of draft.durations) {
      const saved = product.options.find((option) => option.months === duration.months);
      if (!saved) continue;
      const change: DurationChange = { months: duration.months };
      const price = parsePrice(duration.price);
      if (price !== null && price !== saved.priceCop) change.priceCop = price;
      if (duration.active !== saved.active) change.active = duration.active;
      if (Object.keys(change).length > 1) options.push(change);
    }
    if (options.length > 0) changes.options = options;
    return changes;
  }
  const price = parsePrice(draft.price);
  const days = parseDays(draft.accessDays);
  if (price !== null && price !== product.priceCop) changes.priceCop = price;
  if (days !== null && days !== product.accessDays) changes.accessDays = days;
  return changes;
}

export const hasChanges = (changes: ProductChanges) => Object.keys(changes).length > 0;

export function formatAccessDays(days: number): string {
  return days === 1 ? "1 día" : `${days.toLocaleString("es-CO")} días`;
}

/** Cuánto dura lo que se vende: «1 mes · 1 año» con duraciones a la venta, o los días. */
export function formatProductDuration(product: Product): string {
  if (!hasDurations(product)) return formatAccessDays(product.accessDays);
  const onSale = product.options.filter((option) => option.active);
  return onSale.length > 0
    ? onSale.map((option) => formatMonths(option.months)).join(" · ")
    : "Ninguna a la venta";
}

/** El formulario no se puede guardar así: `issues` dice qué corregir. */
export class InvalidProductError extends AppError {
  constructor(readonly issues: ProductIssues) {
    super("INVALID_PRODUCT_FORM", 422);
    this.name = "InvalidProductError";
  }
}

/**
 * El campo de un `INVALID_PRODUCT` de la API (`details.field`: `price_cop`, `access_days` o, en
 * las duraciones, `active` si quedaban todas fuera de la venta), con el mensaje de ese tope. Con
 * duraciones, la API no dice cuál: el aviso va sobre la lista. `null` si el error es otro.
 */
export function productFieldIssue(error: unknown, product?: Product): ProductIssues | null {
  if (!(error instanceof AppError) || error.code !== "INVALID_PRODUCT") return null;
  const details = error.details as { field?: unknown } | undefined;
  if (product && hasDurations(product)) {
    if (details?.field === "price_cop") return { durations: PRICE_RANGE_MESSAGE };
    if (details?.field === "active") return { durations: NO_DURATION_ON_SALE };
    return null;
  }
  if (details?.field === "price_cop") return { price: PRICE_RANGE_MESSAGE };
  if (details?.field === "access_days") return { accessDays: DAYS_RANGE_MESSAGE };
  return null;
}
