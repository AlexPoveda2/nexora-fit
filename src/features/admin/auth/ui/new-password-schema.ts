import { z } from "@/shared/lib/zod";
import { errorMessage } from "@/shared/lib/error-messages";

import { InvalidPasswordError, isValidPassword } from "../domain/password";

export const PASSWORDS_DIFFER = "Las dos contraseñas no coinciden.";

/** La contraseña nueva y su confirmación, con la regla del dominio (`ADM-3`). */
export const newPasswordFields = {
  newPassword: z
    .string()
    .min(1, "Escribe la contraseña nueva.")
    .refine(isValidPassword, errorMessage(new InvalidPasswordError())),
  confirmPassword: z.string().min(1, "Repite la contraseña nueva."),
};

type WithNewPassword = { newPassword: string; confirmPassword: string };

/** Va en `.superRefine` del esquema: la confirmación debe ser igual a la nueva. */
export function checkPasswordsMatch(values: WithNewPassword, ctx: z.RefinementCtx): void {
  if (values.confirmPassword && values.newPassword !== values.confirmPassword) {
    ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: PASSWORDS_DIFFER });
  }
}

export const NEW_PASSWORD_HELP = "De 12 a 128 caracteres. Una frase larga es fácil de recordar.";
