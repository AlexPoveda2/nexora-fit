import type { CaptchaCallbacks, CaptchaProvider, CaptchaTheme } from "@/shared/domain/ports";

export const FAKE_CAPTCHA_TOKEN = "captcha-token-de-prueba";

/** Captcha que siempre entrega un token al dibujarse (guía front §9.3), o falla si se pide. */
export class FakeCaptchaProvider implements CaptchaProvider {
  readonly renders: { theme: CaptchaTheme }[] = [];
  removed = 0;

  constructor(private readonly outcome: "token" | "error" = "token") {}

  render(
    _container: HTMLElement,
    options: { theme: CaptchaTheme },
    callbacks: CaptchaCallbacks,
  ): () => void {
    this.renders.push(options);
    if (this.outcome === "token") callbacks.onToken(FAKE_CAPTCHA_TOKEN);
    else callbacks.onError();
    return () => {
      this.removed += 1;
    };
  }
}
