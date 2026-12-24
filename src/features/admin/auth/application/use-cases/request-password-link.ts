import type { AdminAuthRepository } from "../ports";

export type RequestPasswordLinkInput = {
  /** Tal como lo escribió la persona. */
  email: string;
  /** Turnstile: la API no envía nada sin él (guía front §9.3). */
  captchaToken: string;
};

/** Pide el enlace para crear o cambiar la contraseña. Siempre termina igual, sea o no un admin. */
export async function requestPasswordLink(
  repo: AdminAuthRepository,
  { email, captchaToken }: RequestPasswordLinkInput,
): Promise<void> {
  await repo.requestPasswordLink(email.trim(), captchaToken);
}
