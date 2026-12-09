import type { KeyDetail } from "../../domain/key";
import type { KeyEntitlement } from "../../domain/key";
import { untilRange, validateUntil } from "../../domain/key-actions";
import type { KeysRepository } from "../ports";

/**
 * Ajustar hasta qué día sirve un acceso (`until`, día de Colombia, dentro de `untilRange`). `now`
 * lo pasa quien llama.
 */
export async function extendEntitlement(
  keys: KeysRepository,
  input: { entitlement: KeyEntitlement; until: string; now: Date },
): Promise<KeyDetail> {
  const until = validateUntil(input.until, untilRange(input.entitlement, input.now));
  return keys.updateEntitlement(input.entitlement.id, { until });
}
