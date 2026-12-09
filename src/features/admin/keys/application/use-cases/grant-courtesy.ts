import type { KeyDetail } from "../../domain/key";
import { validateCourtesy, type CourtesyInput } from "../../domain/key-actions";
import type { KeysRepository } from "../ports";

/** Dar una cortesía: valida el plan y los días (1 a 730) antes de llamar a la API. */
export async function grantCourtesy(
  keys: KeysRepository,
  keyId: string,
  input: CourtesyInput,
): Promise<KeyDetail> {
  return keys.grantCourtesy(keyId, validateCourtesy(input));
}
