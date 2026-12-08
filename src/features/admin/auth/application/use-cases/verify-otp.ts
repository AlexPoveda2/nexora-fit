import { normalizeOtpCode } from "../../domain/otp-code";
import type { AdminAuthRepository } from "../ports";

export type VerifyOtpInput = {
  challengeId: string;
  /** Tal como lo escribió la persona. */
  rawCode: string;
};

/**
 * Entra al panel con el código del correo. El formato se revisa antes de llamar a la API
 * (`InvalidOtpFormatError`): cada intento cuenta y el desafío solo admite 5.
 */
export async function verifyOtp(
  repo: AdminAuthRepository,
  { challengeId, rawCode }: VerifyOtpInput,
): Promise<void> {
  await repo.verifyOtp(challengeId, normalizeOtpCode(rawCode));
}
