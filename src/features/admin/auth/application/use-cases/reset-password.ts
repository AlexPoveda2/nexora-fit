import { AppError } from "@/shared/domain/errors";

import { assertValidPassword } from "../../domain/password";
import type { AdminAuthRepository } from "../ports";

export type ResetPasswordInput = {
  /** El token del enlace del correo (`/admin/contrasena?token=…`). */
  token: string;
  password: string;
};

/**
 * Guarda la contraseña con el enlace del correo y abre la sesión. La regla de largo se revisa
 * antes de llamar a la API (`InvalidPasswordError`); un token vacío falla como uno vencido
 * (`INVALID_TOKEN`) para ofrecer pedir otro.
 */
export async function resetPassword(
  repo: AdminAuthRepository,
  { token, password }: ResetPasswordInput,
): Promise<void> {
  assertValidPassword(password);
  const trimmed = token.trim();
  if (!trimmed) throw new AppError("INVALID_TOKEN", 401);
  await repo.resetPassword(trimmed, password);
}
