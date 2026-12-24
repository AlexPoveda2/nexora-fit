import { parseLevelUpDiscount, type StoreSettings } from "../../domain/store-settings";
import type { ProductsRepository } from "../ports";

/**
 * Guarda el descuento por subir de nivel tal como se escribió: valida que sea un entero de 0 a 90
 * antes de llamar a la API. Si no cambió, no la llama.
 */
export async function updateStoreSettings(
  repository: ProductsRepository,
  current: StoreSettings,
  rawLevelUpDiscount: string,
): Promise<StoreSettings> {
  const levelUpDiscountPct = parseLevelUpDiscount(rawLevelUpDiscount);
  if (levelUpDiscountPct === current.levelUpDiscountPct) return current;
  return repository.updateSettings({ levelUpDiscountPct });
}
