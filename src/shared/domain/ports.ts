// Puertos que comparten varias features (guía front §2.4, planeación front §10). Cada uno se
// implementa una sola vez en shared/infrastructure y se entrega por el contenedor.

export type CaptchaTheme = "light" | "dark";

export type CaptchaCallbacks = {
  /** Token nuevo, listo para enviarlo a la API. Sirve para una sola petición. */
  onToken(token: string): void;
  /** El token venció o el desafío se agotó: hay que esperar uno nuevo antes de enviar. */
  onExpire(): void;
  /** No se pudo cargar o resolver el captcha (sin conexión, un bloqueador, llave inválida). */
  onError(): void;
};

/**
 * Captcha (Turnstile) para `/orders`, `/access/recover`, el login de admin y `/access/redeem`
 * tras `CAPTCHA_REQUIRED` (guía front §9.3). En pruebas, un fake que siempre entrega un token.
 */
export interface CaptchaProvider {
  /** Dibuja el desafío dentro de `container` y devuelve la función que lo quita. */
  render(
    container: HTMLElement,
    options: { theme: CaptchaTheme },
    callbacks: CaptchaCallbacks,
  ): () => void;
}
