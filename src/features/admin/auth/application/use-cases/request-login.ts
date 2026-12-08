import type { AdminAuthRepository } from "../ports";

export type RequestLoginInput = {
  /** Tal como lo escribió la persona. */
  email: string;
  /** Turnstile: la API no envía nada sin él (guía front §9.3). */
  captchaToken: string;
};

/** Pide el enlace para entrar al panel. Siempre termina igual, sea o no un admin. */
export async function requestLogin(
  repo: AdminAuthRepository,
  { email, captchaToken }: RequestLoginInput,
): Promise<void> {
  await repo.requestLogin(email.trim(), captchaToken);
}
