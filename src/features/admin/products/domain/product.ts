import { AppError } from "@/shared/domain/errors";

// Productos de la tienda que Sam edita desde el panel (TF-40, endpoints §10.8): precio, duración
// del acceso y si se vende. El slug, el nombre y el tipo no se editan.

export type ProductType = "plan" | "pack" | "direct_access" | "custom";

export const PRODUCT_TYPE_LABEL: Record<ProductType, string> = {
  plan: "Plan",
  pack: "Pack completo",
  direct_access: "Acceso directo",
  custom: "Plan personalizado",
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  type: ProductType;
  priceCop: number;
  accessDays: number;
  active: boolean;
};

/** Topes de la API: 1.500 es el mínimo que Wompi reporta para un cobro. */
export const MIN_PRICE_COP = 1_500;
export const MAX_PRICE_COP = 20_000_000;
export const MIN_ACCESS_DAYS = 1;
export const MAX_ACCESS_DAYS = 3_650;

/** Lo que cambia (`PATCH /admin/products/{id}`, parcial). */
export type ProductChanges = { priceCop?: number; accessDays?: number; active?: boolean };

/** El formulario tal como se escribe. */
export type ProductDraft = { price: string; accessDays: string; active: boolean };
export type ProductField = "price" | "accessDays";
export type ProductIssues = Partial<Record<ProductField, string>>;

// El dominio no formatea moneda (eso es de la UI): los topes van escritos, iguales a MIN/MAX.
export const PRICE_RANGE_MESSAGE = "El precio va de $ 1.500 a $ 20.000.000.";
export const DAYS_RANGE_MESSAGE = `La duración va de ${MIN_ACCESS_DAYS} a ${MAX_ACCESS_DAYS} días.`;

export function toProductDraft(product: Product): ProductDraft {
  return {
    price: String(product.priceCop),
    accessDays: String(product.accessDays),
    active: product.active,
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

export function validateProduct(draft: ProductDraft): ProductIssues {
  const issues: ProductIssues = {};
  const price = parsePrice(draft.price);
  if (!draft.price.trim()) issues.price = "Escribe el precio.";
  else if (price === null) issues.price = "En pesos enteros, sin centavos: 180.000.";
  else if (price < MIN_PRICE_COP || price > MAX_PRICE_COP) issues.price = PRICE_RANGE_MESSAGE;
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
  const price = parsePrice(draft.price);
  const days = parseDays(draft.accessDays);
  if (price !== null && price !== product.priceCop) changes.priceCop = price;
  if (days !== null && days !== product.accessDays) changes.accessDays = days;
  if (draft.active !== product.active) changes.active = draft.active;
  return changes;
}

export const hasChanges = (changes: ProductChanges) => Object.keys(changes).length > 0;

export function formatAccessDays(days: number): string {
  return days === 1 ? "1 día" : `${days.toLocaleString("es-CO")} días`;
}

/** El formulario no se puede guardar así: `issues` dice qué corregir. */
export class InvalidProductError extends AppError {
  constructor(readonly issues: ProductIssues) {
    super("INVALID_PRODUCT_FORM", 422);
    this.name = "InvalidProductError";
  }
}

/**
 * El campo de un `INVALID_PRODUCT` de la API (`details.field`: `price_cop` o `access_days`), con
 * el mensaje de ese tope. `null` si el error es otro.
 */
export function productFieldIssue(error: unknown): ProductIssues | null {
  if (!(error instanceof AppError) || error.code !== "INVALID_PRODUCT") return null;
  const details = error.details as { field?: unknown } | undefined;
  if (details?.field === "price_cop") return { price: PRICE_RANGE_MESSAGE };
  if (details?.field === "access_days") return { accessDays: DAYS_RANGE_MESSAGE };
  return null;
}
