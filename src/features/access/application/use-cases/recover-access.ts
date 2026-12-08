import type { AccessRepository } from "../ports";

export type RecoverInput = {
  /** Tal como lo escribió la persona. */
  email: string;
  /** Turnstile: la API no envía nada sin él (guía front §9.3). */
  captchaToken: string;
};

/**
 * «¿Perdiste tu código?» (planeación §5.2, §5.6): pide a la API que envíe el código y un enlace
 * para entrar al correo de la compra. El resultado es el mismo exista o no el correo, así que la
 * pantalla siempre muestra la misma confirmación.
 */
export async function recoverAccess(
  repo: AccessRepository,
  { email, captchaToken }: RecoverInput,
): Promise<void> {
  await repo.recover(email.trim(), captchaToken);
}
