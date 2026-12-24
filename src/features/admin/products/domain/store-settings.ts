import { AppError } from "@/shared/domain/errors";

// Ajustes de la tienda (`GET` y `PATCH /admin/settings`, contrato §10.6). Hoy solo hay uno: el
// descuento por subir de nivel (politicas.md `NIV-4`). Quien compró el Básico de un deporte (suelto
// o en el Pack Básico) lo tiene al comprar el Intermedio de ese deporte; quien compró el Pack
// Básico, en el Pack Intermedio. Vale para las órdenes nuevas; 0 % lo apaga.

export type StoreSettings = {
  /** Entero de 0 a 90; 0 lo apaga. */
  levelUpDiscountPct: number;
};

/** Topes de la API (`UpdateStoreSettings`). */
export const LEVEL_UP_DISCOUNT_MIN = 0;
export const LEVEL_UP_DISCOUNT_MAX = 90;

export const LEVEL_UP_DISCOUNT_RANGE_MESSAGE = `Escribe un número entero de ${LEVEL_UP_DISCOUNT_MIN} a ${LEVEL_UP_DISCOUNT_MAX}.`;

/** Un porcentaje que no es un entero de 0 a 90 (la validación o la API, `INVALID_STORE_SETTINGS`). */
export class InvalidStoreSettingsError extends AppError {
  constructor() {
    super("INVALID_STORE_SETTINGS", 422, undefined, { field: "level_up_discount_pct" });
    this.name = "InvalidStoreSettingsError";
  }
}

/**
 * El porcentaje tal como se escribe («20», « 35 », «15 %») como entero de 0 a 90. Falla con
 * `InvalidStoreSettingsError` si está vacío, tiene decimales o se sale del rango.
 */
export function parseLevelUpDiscount(raw: string): number {
  const text = raw.trim().replace(/\s*%$/, "");
  const value = /^\d{1,3}$/.test(text) ? Number(text) : Number.NaN;
  if (!(value >= LEVEL_UP_DISCOUNT_MIN && value <= LEVEL_UP_DISCOUNT_MAX)) {
    throw new InvalidStoreSettingsError();
  }
  return value;
}

/** La API o la validación rechazaron el porcentaje: el error va en el campo. */
export const isInvalidLevelUpDiscount = (error: unknown) =>
  error instanceof AppError && error.code === "INVALID_STORE_SETTINGS";
