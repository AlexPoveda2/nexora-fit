import { assertValidPassword } from "../../domain/password";
import type { AdminAuthRepository } from "../ports";

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

/**
 * Cambia la contraseña desde el panel; la API cierra las demás sesiones del admin. La nueva se
 * revisa antes de llamar a la API: cada intento cuenta en su límite.
 */
export async function changePassword(
  repo: AdminAuthRepository,
  { currentPassword, newPassword }: ChangePasswordInput,
): Promise<void> {
  assertValidPassword(newPassword);
  await repo.changePassword(currentPassword, newPassword);
}
