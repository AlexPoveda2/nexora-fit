// Categorías de video de cada deporte (`GOL` = Golpes de boxeo). El código entra en el ID de cada
// video, así que no cambia nunca; el nombre y el orden sí.

import { AppError } from "@/shared/domain/errors";

export const CATEGORY_NAME_MAX = 80;
export const CATEGORY_POSITION_MAX = 10_000;

const CATEGORY_CODE = /^[A-Z]{3}$/;

export type NewCategory = { code: string; name: string; position: number | null };
export type CategoryChanges = { name?: string; position?: number };

export class InvalidCategoryError extends AppError {
  constructor() {
    super("INVALID_CATEGORY", 422);
    this.name = "InvalidCategoryError";
  }
}

/** `" gol "` → `"GOL"`, sin validar. */
export function normalizeCategoryCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isCategoryCode(raw: string): boolean {
  return CATEGORY_CODE.test(normalizeCategoryCode(raw));
}

export function isCategoryPosition(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= CATEGORY_POSITION_MAX;
}

/** La categoría lista para mandar. Falla con `InvalidCategoryError` con las reglas de la API. */
export function checkNewCategory(category: NewCategory): NewCategory {
  const code = normalizeCategoryCode(category.code);
  const name = category.name.trim();
  if (
    !CATEGORY_CODE.test(code) ||
    !name ||
    name.length > CATEGORY_NAME_MAX ||
    (category.position !== null && !isCategoryPosition(category.position))
  ) {
    throw new InvalidCategoryError();
  }
  return { code, name, position: category.position };
}
