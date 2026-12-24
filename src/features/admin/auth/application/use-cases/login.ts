import type { AdminAuthRepository, LoginOutcome } from "../ports";

export type LoginInput = {
  /** Tal como lo escribió la persona. */
  email: string;
  /** Tal cual: la contraseña no se recorta. */
  password: string;
  /** Turnstile: la API no deja intentar sin él (guía front §9.3). */
  captchaToken: string;
};

/** Entra con correo y contraseña; el primer ingreso del mes en el dispositivo pide el código. */
export async function login(
  repo: AdminAuthRepository,
  { email, password, captchaToken }: LoginInput,
): Promise<LoginOutcome> {
  return repo.login(email.trim(), password, captchaToken);
}
