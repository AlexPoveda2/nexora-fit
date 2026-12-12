import { normalizeAccessCode } from "../../domain/access-code";
import type { AccessRepository, RedeemResult } from "../ports";

export type RedeemInput = {
  /** Tal como lo escribió la persona. */
  rawCode: string;
  /** Solo después de que la API pidió captcha (`CAPTCHA_REQUIRED`). */
  captchaToken?: string;
};

/**
 * Entrar con el código (guía front §3). Normaliza antes de llamar a la API: si el formato es
 * inválido falla con `InvalidAccessCodeFormatError`, y si es la referencia de una orden con
 * `OrderReferenceNotCodeError`; en ninguno de los dos casos gasta un intento.
 */
export async function redeemCode(
  repo: AccessRepository,
  { rawCode, captchaToken }: RedeemInput,
): Promise<RedeemResult> {
  const code = normalizeAccessCode(rawCode);
  return repo.redeem(code, captchaToken);
}
